# 🍃 FlavourNest – Smart Leftover Recipe Finder

A Flask-based web app that helps users find recipes based on ingredients they have at hand.

## Project Structure

```
recipe_finder/
├── app.py                    # Flask backend
├── requirements.txt
├── recipes_data.json         # Auto-created on first run (in-memory DB)
├── templates/
│   ├── base.html             # Shared navbar + footer
│   ├── index.html            # Home page (search + recipe grid)
│   └── add_recipe.html       # Add Recipe page
└── static/
    ├── css/style.css         # Full stylesheet
    ├── js/
    │   ├── main.js           # Burger menu
    │   ├── home.js           # Search, filter, recipe grid, modal
    │   └── add_recipe.js     # Image upload, ingredient tags, form submit
    └── uploads/              # User-uploaded recipe images
```

## Setup & Run

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Run the app
python app.py

# 3. Open browser
http://localhost:5000
```

## Features

### Home Page
- Sticky navbar with brand logo + nav links
- Hero section with live search bar (searches by recipe name OR ingredient)
- Cuisine & prep-time filter pills
- Full-width banner image strip
- Responsive recipe grid with card hover effects
- Click any card → recipe detail modal with star rating

### Add Recipe Page
- Drag-and-drop / click image upload with live preview
- Ingredient tag input (press Enter or comma to add, Backspace to remove)
- Cuisine selector & prep time field
- Multi-line instructions textarea
- Success toast + redirect to home on publish

## AWS RDS Integration (future)

Replace the JSON file storage in `app.py` with:

```python
from flask_sqlalchemy import SQLAlchemy

app.config['SQLALCHEMY_DATABASE_URI'] = (
    'mysql+pymysql://username:password@your-rds-endpoint.amazonaws.com/flavournest'
)
db = SQLAlchemy(app)
```

Then define `Recipe` and `Ingredient` models as tables.
