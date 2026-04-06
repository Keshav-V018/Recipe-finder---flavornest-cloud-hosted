/* ════════════════════════════════════════════════════════════
   FlavourNest – home.js
   Smart Leftover Recipe Recommendation System
   ════════════════════════════════════════════════════════════ */

/* ── State ── */
let allRecipes       = [];
let activeCuisine    = '';
let activeTime       = '';
let currentRecipeId  = null;
let ctxRecipe        = null;
let userIngredients  = [];   // tags typed by user

/* ── DOM refs ── */
const searchInput     = document.getElementById('searchInput');
const clearBtn        = document.getElementById('clearBtn');
const ingredientInput = document.getElementById('ingredientInput');
const ingTagList      = document.getElementById('ingTagList');
const ingClearBtn     = document.getElementById('ingClearBtn');
const recipeGrid      = document.getElementById('recipeGrid');
const recipeCount     = document.getElementById('recipeCount');
const emptyState      = document.getElementById('emptyState');
const loading         = document.getElementById('loading');
const modalBackdrop   = document.getElementById('modalBackdrop');
const modalClose      = document.getElementById('modalClose');
const ctxMenu         = document.getElementById('ctxMenu');
const ctxEdit         = document.getElementById('ctxEdit');
const ctxDelete       = document.getElementById('ctxDelete');
const deleteBackdrop  = document.getElementById('deleteBackdrop');
const cancelDelete    = document.getElementById('cancelDelete');
const confirmDelete   = document.getElementById('confirmDelete');
const toast           = document.getElementById('toast');

/* ── Toast ── */
function showToast(msg, ok = true) {
  toast.textContent = msg;
  toast.style.background = ok ? '#6b8c6a' : '#b94040';
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3200);
}

/* ══════════════════════════════════════════════
   INGREDIENT TAG INPUT
   ══════════════════════════════════════════════ */
function renderIngTags() {
  ingTagList.innerHTML = userIngredients.map((ing, i) => `
    <span class="ing-tag">
      ${ing}
      <button type="button" data-i="${i}">✕</button>
    </span>
  `).join('');

  ingTagList.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      userIngredients.splice(+btn.dataset.i, 1);
      renderIngTags();
      triggerFetch();
    });
  });

  ingClearBtn.style.display = userIngredients.length ? 'flex' : 'none';
}

function addIngredient(val) {
  val.split(',').map(s => s.trim().toLowerCase()).filter(Boolean).forEach(v => {
    if (v && !userIngredients.includes(v)) userIngredients.push(v);
  });
  ingredientInput.value = '';
  renderIngTags();
  triggerFetch();
}

ingredientInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    if (ingredientInput.value.trim()) addIngredient(ingredientInput.value);
  }
  if (e.key === 'Backspace' && !ingredientInput.value && userIngredients.length) {
    userIngredients.pop();
    renderIngTags();
    triggerFetch();
  }
});

ingredientInput.addEventListener('blur', () => {
  if (ingredientInput.value.trim()) addIngredient(ingredientInput.value);
});

ingClearBtn.addEventListener('click', () => {
  userIngredients = [];
  renderIngTags();
  triggerFetch();
});

/* ══════════════════════════════════════════════
   FETCH & RENDER
   ══════════════════════════════════════════════ */
async function fetchRecipes(query = '', cuisine = '', maxTime = '') {
  loading.style.display = 'block';
  recipeGrid.style.display = 'none';
  emptyState.style.display = 'none';

  const params = new URLSearchParams();
  if (query)                      params.set('q', query);
  if (cuisine)                    params.set('cuisine', cuisine);
  if (maxTime)                    params.set('max_time', maxTime);
  if (userIngredients.length)     params.set('user_ingredients', userIngredients.join(','));

  try {
    const res  = await fetch(`/api/recipes?${params}`);
    const data = await res.json();
    allRecipes = data;
    renderGrid(data);
  } catch (e) {
    console.error(e);
    showToast('Could not load recipes.', false);
  } finally {
    loading.style.display = 'none';
  }
}

/* ── Match percentage → colour class ── */
function matchClass(pct) {
  if (pct >= 80) return 'match-high';
  if (pct >= 40) return 'match-mid';
  return 'match-low';
}

function renderGrid(recipes) {
  recipeGrid.innerHTML = '';
  const hasIngFilter = userIngredients.length > 0;

  if (!recipes.length) {
    emptyState.style.display = 'block';
    recipeCount.textContent = '0 recipes';
    return;
  }

  emptyState.style.display = 'none';
  recipeGrid.style.display = 'grid';
  recipeCount.textContent = `${recipes.length} recipe${recipes.length !== 1 ? 's' : ''}`;

  recipes.forEach((r, i) => {
    const card = document.createElement('div');
    card.className = 'recipe-card';
    card.dataset.id = r.id;
    card.style.animationDelay = `${i * 55}ms`;

    const ratingText = r.rating ? `★ ${r.rating}` : 'Not rated';

    /* ── Smart badges (only when user typed ingredients) ── */
    let smartBadges = '';
    if (hasIngFilter) {
      const cls = matchClass(r.match_pct || 0);
      smartBadges = `
        <div class="card-smart-row">
          <span class="match-badge ${cls}">${r.match_pct || 0}% match</span>
          <span class="score-badge">⭐ Score: ${r.score || 0}</span>
        </div>`;
      if (r.missing && r.missing.length) {
        smartBadges += `
          <div class="card-missing">
            🛒 Need: ${r.missing.slice(0,3).join(', ')}${r.missing.length > 3 ? ` +${r.missing.length-3} more` : ''}
          </div>`;
      } else if ((r.match_pct || 0) === 100) {
        smartBadges += `<div class="card-missing card-perfect">✅ You have all ingredients!</div>`;
      }
    }

    /* Rank badge for top 3 when ingredients typed */
    let rankBadge = '';
    if (hasIngFilter && i < 3) {
      const medals = ['🥇', '🥈', '🥉'];
      rankBadge = `<span class="rank-badge">${medals[i]}</span>`;
    }

    card.innerHTML = `
      <div class="card-img-wrap">
        <img src="${r.image}" alt="${r.name}" loading="lazy"
             onerror="this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&q=80'"/>
        <span class="card-time">⏱ ${r.prep_time} min</span>
        ${rankBadge}
      </div>
      <div class="card-body">
        <div class="card-cuisine">${r.cuisine || 'Recipe'}</div>
        <div class="card-name">${r.name}</div>
        ${smartBadges}
        <div class="card-ingredients">🧂 ${r.ingredients.join(', ')}</div>
        <div class="card-footer">
          <span class="card-rating">${ratingText}</span>
          <span class="card-btn">View Recipe →</span>
        </div>
      </div>
      <div class="ctx-hint">Right-click for options</div>
    `;

    card.addEventListener('click', (e) => { if (e.button !== 0) return; openModal(r); });
    card.addEventListener('contextmenu', (e) => { e.preventDefault(); ctxRecipe = r; positionCtxMenu(e.clientX, e.clientY); });
    recipeGrid.appendChild(card);
  });
}

/* ══════════════════════════════════════════════
   DETAIL MODAL
   ══════════════════════════════════════════════ */
function openModal(r) {
  currentRecipeId = r.id;
  const hasIng = userIngredients.length > 0;

  document.getElementById('modalImg').src    = r.image;
  document.getElementById('modalImg').alt    = r.name;
  document.getElementById('modalName').textContent = r.name;
  document.getElementById('modalCuisine').textContent = r.cuisine || 'Recipe';
  document.getElementById('modalTime').textContent    = `⏱ ${r.prep_time} min`;
  document.getElementById('modalRating').textContent  = r.rating ? `★ ${r.rating}` : 'Not yet rated';

  /* Score tag */
  const scoreTag = document.getElementById('modalScore');
  if (hasIng && r.score !== undefined) {
    scoreTag.textContent = `⭐ Score: ${r.score}`;
    scoreTag.style.display = 'inline-block';
  } else {
    scoreTag.style.display = 'none';
  }

  /* Smart stats panel */
  const smartStats = document.getElementById('smartStats');
  if (hasIng) {
    document.getElementById('statMatch').textContent         = `${r.match_pct || 0}%`;
    document.getElementById('statScore').textContent         = r.score || 0;
    document.getElementById('statMissingCount').textContent  = (r.missing || []).length;
    smartStats.style.display = 'flex';
  } else {
    smartStats.style.display = 'none';
  }

  /* Missing ingredients */
  const missingSection = document.getElementById('missingSection');
  const missingList    = document.getElementById('modalMissing');
  if (hasIng && r.missing && r.missing.length) {
    missingList.innerHTML = r.missing.map(m => `<li class="missing-item">🛒 ${m}</li>`).join('');
    missingSection.style.display = 'block';
  } else {
    missingSection.style.display = 'none';
  }

  /* Ingredients — highlight matched ones */
  const ul = document.getElementById('modalIngredients');
  ul.innerHTML = r.ingredients.map(ing => {
    const userSet = userIngredients;
    const isMatched = userSet.some(u => ing.toLowerCase().includes(u) || u.includes(ing.toLowerCase()));
    return `<li class="${hasIng ? (isMatched ? 'ing-matched' : 'ing-missing-item') : ''}">${ing}</li>`;
  }).join('');

  document.getElementById('modalInstructions').textContent = r.instructions;

  /* YouTube button */
  const ytSection = document.getElementById('youtubeSection');
  const ytBtn     = document.getElementById('youtubeBtn');
  if (r.youtube_link) {
    ytBtn.href = r.youtube_link;
    ytSection.style.display = 'block';
  } else {
    ytSection.style.display = 'none';
  }

  document.querySelectorAll('.star').forEach(s => s.classList.remove('selected', 'hovered'));
  modalBackdrop.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modalBackdrop.classList.remove('open');
  document.body.style.overflow = '';
  currentRecipeId = null;
}

modalClose.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', e => { if (e.target === modalBackdrop) closeModal(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); deleteBackdrop.classList.remove('open'); }
});

/* ── Star rating ── */
const stars = document.querySelectorAll('.star');
stars.forEach(star => {
  star.addEventListener('mouseenter', () => {
    const val = +star.dataset.val;
    stars.forEach(s => s.classList.toggle('hovered', +s.dataset.val <= val));
  });
  star.addEventListener('mouseleave', () => stars.forEach(s => s.classList.remove('hovered')));
  star.addEventListener('click', async () => {
    const val = +star.dataset.val;
    stars.forEach(s => s.classList.toggle('selected', +s.dataset.val <= val));
    if (!currentRecipeId) return;
    try {
      const res  = await fetch(`/api/recipes/${currentRecipeId}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: val }),
      });
      const data = await res.json();
      document.getElementById('modalRating').textContent = `★ ${data.new_rating}`;
    } catch (e) { console.error(e); }
  });
});

/* ══════════════════════════════════════════════
   CONTEXT MENU
   ══════════════════════════════════════════════ */
function positionCtxMenu(x, y) {
  ctxMenu.style.display = 'block';
  const menuW = ctxMenu.offsetWidth  || 180;
  const menuH = ctxMenu.offsetHeight || 90;
  ctxMenu.style.left = (x + menuW > window.innerWidth  ? x - menuW : x) + 'px';
  ctxMenu.style.top  = (y + menuH > window.innerHeight ? y - menuH : y) + 'px';
  ctxMenu.classList.add('visible');
}

function hideCtxMenu() {
  ctxMenu.classList.remove('visible');
  setTimeout(() => { ctxMenu.style.display = 'none'; }, 150);
}

document.addEventListener('click', hideCtxMenu);
document.addEventListener('contextmenu', e => { if (!e.target.closest('.recipe-card')) hideCtxMenu(); });

ctxEdit.addEventListener('click', () => { if (ctxRecipe) window.location.href = `/edit-recipe/${ctxRecipe.id}`; });

ctxDelete.addEventListener('click', () => {
  if (!ctxRecipe) return;
  document.getElementById('deleteRecipeName').textContent = ctxRecipe.name;
  deleteBackdrop.classList.add('open');
});

cancelDelete.addEventListener('click', () => deleteBackdrop.classList.remove('open'));

confirmDelete.addEventListener('click', async () => {
  if (!ctxRecipe) return;
  const id = ctxRecipe.id;
  deleteBackdrop.classList.remove('open');
  try {
    const res  = await fetch(`/api/recipes/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast('🗑️ Recipe deleted.');
      allRecipes = allRecipes.filter(r => r.id !== id);
      renderGrid(allRecipes);
    } else {
      showToast('Could not delete recipe.', false);
    }
  } catch { showToast('Network error.', false); }
  ctxRecipe = null;
});

deleteBackdrop.addEventListener('click', e => {
  if (e.target === deleteBackdrop) deleteBackdrop.classList.remove('open');
});

/* ══════════════════════════════════════════════
   SEARCH & FILTERS
   ══════════════════════════════════════════════ */
let debounceTimer;
function triggerFetch() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    fetchRecipes(searchInput.value.trim(), activeCuisine, activeTime);
  }, 300);
}

searchInput.addEventListener('input', () => {
  clearBtn.style.display = searchInput.value ? 'flex' : 'none';
  triggerFetch();
});

clearBtn.addEventListener('click', () => {
  searchInput.value = '';
  clearBtn.style.display = 'none';
  triggerFetch();
  searchInput.focus();
});

document.querySelectorAll('.pill[data-cuisine]').forEach(pill => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.pill[data-cuisine]').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    activeCuisine = pill.dataset.cuisine;
    triggerFetch();
  });
});

document.querySelectorAll('.pill[data-time]').forEach(pill => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.pill[data-time]').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    activeTime = pill.dataset.time;
    triggerFetch();
  });
});

/* ── Init ── */
fetchRecipes();
