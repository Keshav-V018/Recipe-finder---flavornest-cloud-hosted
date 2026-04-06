from flask import Flask, render_template, request, jsonify, redirect, url_for
import os
import uuid
from datetime import datetime
from werkzeug.utils import secure_filename
import pymysql
import pymysql.cursors

app = Flask(__name__)
app.config['SECRET_KEY'] = 'flavournest-secret-2024'
app.config['UPLOAD_FOLDER'] = os.path.join('static', 'uploads')
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}

# ── AWS RDS Configuration ─────────────────────────────────────────────────────
DB_CONFIG = {
    'host':        os.environ.get('RDS_HOST',     'flavournest-db.cz2e0kecwfba.eu-north-1.rds.amazonaws.com'),
    'port':        int(os.environ.get('RDS_PORT',  3306)),
    'user':        os.environ.get('RDS_USER',     'admin'),
    'password':    os.environ.get('RDS_PASSWORD', 'keshavshetty'),
    'db':          os.environ.get('RDS_DB',       'flavournest'),
    'charset':     'utf8mb4',
    'cursorclass': pymysql.cursors.DictCursor,
    'autocommit':  True,
}

def get_db():
    return pymysql.connect(**DB_CONFIG)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def row_to_dict(row):
    """Convert a DB row to the dict shape the frontend expects."""
    if not row:
        return None
    ingredients_raw = row.get('ingredients', '')
    ingredients = [i.strip() for i in ingredients_raw.split(',') if i.strip()]
    return {
        'id':           str(row['id']),
        'name':         row['name'],
        'cuisine':      row.get('cuisine', ''),
        'prep_time':    row.get('prep_time', 0),
        'ingredients':  ingredients,
        'instructions': row.get('instructions', ''),
        'image':        row.get('image_url') or 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&q=80',
        'rating':       float(row.get('rating', 0) or 0),
        'youtube_link': row.get('youtube_link', '') or '',
        'created_at':   str(row.get('created_at', '')),
    }

# ── Smart Recommendation Logic ────────────────────────────────────────────────

def calculate_smart_scores(recipes, user_ingredients):
    """
    For each recipe calculate:
      - match_pct   : (matched / total recipe ingredients) * 100
      - missing     : list of ingredients the user doesn't have
      - score       : (match_pct * 0.8) + (rating * 4)
    Then sort by score descending.
    """
    if not user_ingredients:
        # No ingredients typed → score = rating * 4, match = 0
        for r in recipes:
            r['match_pct']  = 0
            r['missing']    = []
            r['score']      = round(float(r['rating']) * 4, 1)
        recipes.sort(key=lambda x: x['score'], reverse=True)
        return recipes

    user_set = set(i.strip().lower() for i in user_ingredients if i.strip())

    for r in recipes:
        recipe_ings = [i.strip().lower() for i in r['ingredients']]
        total       = len(recipe_ings)
        if total == 0:
            r['match_pct'] = 0
            r['missing']   = []
            r['score']     = 0
            continue

        matched = sum(
            1 for ri in recipe_ings
            if any(ri in ui or ui in ri for ui in user_set)
        )
        missing = [
            ri for ri in recipe_ings
            if not any(ri in ui or ui in ri for ui in user_set)
        ]

        match_pct = round((matched / total) * 100, 1)
        score     = round((match_pct * 0.8) + (float(r['rating']) * 4), 1)

        r['match_pct'] = match_pct
        r['missing']   = missing
        r['score']     = score

    recipes.sort(key=lambda x: x['score'], reverse=True)
    return recipes

# ── Page Routes ───────────────────────────────────────────────────────────────

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/add-recipe')
def add_recipe_page():
    return render_template('add_recipe.html')

@app.route('/edit-recipe/<recipe_id>')
def edit_recipe_page(recipe_id):
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM recipes WHERE id = %s", (recipe_id,))
            row = cur.fetchone()
        recipe = row_to_dict(row)
        if not recipe:
            return redirect(url_for('home'))
        return render_template('add_recipe.html', recipe=recipe, edit_mode=True)
    finally:
        conn.close()

# ── API: GET all / search recipes ─────────────────────────────────────────────

@app.route('/api/recipes', methods=['GET'])
def get_recipes():
    query           = request.args.get('q', '').strip()
    cuisine         = request.args.get('cuisine', '').strip()
    max_time        = request.args.get('max_time', type=int)
    # Comma-separated ingredients the user has typed in the smart search bar
    user_ings_raw   = request.args.get('user_ingredients', '').strip()
    user_ingredients = [i.strip() for i in user_ings_raw.split(',') if i.strip()] if user_ings_raw else []

    sql    = "SELECT * FROM recipes WHERE 1=1"
    params = []

    if query:
        sql += " AND (name LIKE %s OR ingredients LIKE %s)"
        like = f"%{query}%"
        params += [like, like]
    if cuisine:
        sql += " AND LOWER(cuisine) = %s"
        params.append(cuisine.lower())
    if max_time:
        sql += " AND prep_time <= %s"
        params.append(max_time)

    # No ORDER BY here — Python will sort by recommendation score
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            rows = cur.fetchall()
        recipes = [row_to_dict(r) for r in rows]
        recipes = calculate_smart_scores(recipes, user_ingredients)
        return jsonify(recipes)
    finally:
        conn.close()

# ── API: GET single recipe ────────────────────────────────────────────────────

@app.route('/api/recipes/<recipe_id>', methods=['GET'])
def get_recipe(recipe_id):
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM recipes WHERE id = %s", (recipe_id,))
            row = cur.fetchone()
        if not row:
            return jsonify({'error': 'Not found'}), 404
        return jsonify(row_to_dict(row))
    finally:
        conn.close()

# ── API: CREATE recipe ────────────────────────────────────────────────────────

@app.route('/api/recipes', methods=['POST'])
def add_recipe():
    name            = request.form.get('name', '').strip()
    cuisine         = request.form.get('cuisine', '').strip()
    prep_time       = request.form.get('prep_time', 0)
    ingredients_raw = request.form.get('ingredients', '').strip()
    instructions    = request.form.get('instructions', '').strip()
    youtube_link    = request.form.get('youtube_link', '').strip()

    if not name or not ingredients_raw or not instructions:
        return jsonify({'error': 'Name, ingredients, and instructions are required'}), 400

    ingredients = ', '.join(i.strip() for i in ingredients_raw.split(',') if i.strip())
    image_url   = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&q=80'

    if 'image' in request.files:
        file = request.files['image']
        if file and file.filename and allowed_file(file.filename):
            filename = secure_filename(f"{uuid.uuid4()}_{file.filename}")
            upload_path = os.path.join(app.root_path, app.config['UPLOAD_FOLDER'])
            os.makedirs(upload_path, exist_ok=True)
            file.save(os.path.join(upload_path, filename))
            image_url = url_for('static', filename=f'uploads/{filename}')

    recipe_id = str(uuid.uuid4())
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """INSERT INTO recipes (id, name, cuisine, prep_time, ingredients,
                   instructions, image_url, rating, youtube_link, created_at)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (recipe_id, name, cuisine,
                 int(prep_time) if str(prep_time).isdigit() else 0,
                 ingredients, instructions, image_url, 0,
                 youtube_link, datetime.now().strftime('%Y-%m-%d'))
            )
        return jsonify({'success': True, 'id': recipe_id}), 201
    finally:
        conn.close()

# ── API: UPDATE recipe ────────────────────────────────────────────────────────

@app.route('/api/recipes/<recipe_id>', methods=['PUT'])
def update_recipe(recipe_id):
    name            = request.form.get('name', '').strip()
    cuisine         = request.form.get('cuisine', '').strip()
    prep_time       = request.form.get('prep_time', 0)
    ingredients_raw = request.form.get('ingredients', '').strip()
    instructions    = request.form.get('instructions', '').strip()
    youtube_link    = request.form.get('youtube_link', '').strip()

    if not name or not ingredients_raw or not instructions:
        return jsonify({'error': 'Name, ingredients, and instructions are required'}), 400

    ingredients = ', '.join(i.strip() for i in ingredients_raw.split(',') if i.strip())

    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT image_url FROM recipes WHERE id = %s", (recipe_id,))
            row = cur.fetchone()
        if not row:
            return jsonify({'error': 'Recipe not found'}), 404

        image_url = row['image_url']
        if 'image' in request.files:
            file = request.files['image']
            if file and file.filename and allowed_file(file.filename):
                filename = secure_filename(f"{uuid.uuid4()}_{file.filename}")
                upload_path = os.path.join(app.root_path, app.config['UPLOAD_FOLDER'])
                os.makedirs(upload_path, exist_ok=True)
                file.save(os.path.join(upload_path, filename))
                image_url = url_for('static', filename=f'uploads/{filename}')

        with conn.cursor() as cur:
            cur.execute(
                """UPDATE recipes SET name=%s, cuisine=%s, prep_time=%s,
                   ingredients=%s, instructions=%s, image_url=%s,
                   youtube_link=%s WHERE id=%s""",
                (name, cuisine,
                 int(prep_time) if str(prep_time).isdigit() else 0,
                 ingredients, instructions, image_url,
                 youtube_link, recipe_id)
            )
        return jsonify({'success': True})
    finally:
        conn.close()

# ── API: DELETE recipe ────────────────────────────────────────────────────────

@app.route('/api/recipes/<recipe_id>', methods=['DELETE'])
def delete_recipe(recipe_id):
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM recipes WHERE id = %s", (recipe_id,))
            affected = cur.rowcount
        if affected == 0:
            return jsonify({'error': 'Recipe not found'}), 404
        return jsonify({'success': True})
    finally:
        conn.close()

# ── API: RATE recipe ──────────────────────────────────────────────────────────

@app.route('/api/recipes/<recipe_id>/rate', methods=['POST'])
def rate_recipe(recipe_id):
    data   = request.get_json()
    rating = data.get('rating', 0)

    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT rating FROM recipes WHERE id = %s", (recipe_id,))
            row = cur.fetchone()
        if not row:
            return jsonify({'error': 'Not found'}), 404

        old        = float(row['rating'] or 0)
        new_rating = round((old + rating) / 2, 1) if old else float(rating)

        with conn.cursor() as cur:
            cur.execute("UPDATE recipes SET rating=%s WHERE id=%s", (new_rating, recipe_id))
        return jsonify({'success': True, 'new_rating': new_rating})
    finally:
        conn.close()

if __name__ == '__main__':
    os.makedirs(os.path.join('static', 'uploads'), exist_ok=True)
    app.run(debug=True, port=5000)
