/* ── Image Upload ── */
const uploadZone        = document.getElementById('uploadZone');
const imageInput        = document.getElementById('imageInput');
const uploadPlaceholder = document.getElementById('uploadPlaceholder');
const imagePreview      = document.getElementById('imagePreview');
const imgChangeBtn      = document.getElementById('imgChangeBtn');

uploadZone.addEventListener('click', (e) => {
  if (e.target === imgChangeBtn) return;
  imageInput.click();
});
imgChangeBtn.addEventListener('click', (e) => { e.stopPropagation(); imageInput.click(); });

imageInput.addEventListener('change', () => {
  const file = imageInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    imagePreview.src = e.target.result;
    imagePreview.style.display = 'block';
    uploadPlaceholder.style.display = 'none';
    imgChangeBtn.style.display = 'block';
  };
  reader.readAsDataURL(file);
});

uploadZone.addEventListener('dragover',  e => { e.preventDefault(); uploadZone.style.borderColor = 'var(--rust)'; });
uploadZone.addEventListener('dragleave', ()  => { uploadZone.style.borderColor = 'var(--tan)'; });
uploadZone.addEventListener('drop', e => {
  e.preventDefault();
  uploadZone.style.borderColor = 'var(--tan)';
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('image/')) {
    const dt = new DataTransfer();
    dt.items.add(file);
    imageInput.files = dt.files;
    imageInput.dispatchEvent(new Event('change'));
  }
});

/* ── Ingredient Tag Input ── */
const ingredientTyping  = document.getElementById('ingredientTyping');
const tagList           = document.getElementById('tagList');
const ingredientsHidden = document.getElementById('ingredientsHidden');
const tagWrap           = document.getElementById('tagWrap');
let ingredients = [];

/* Pre-fill ingredients when in edit mode */
if (window.EDIT_MODE && window.EDIT_INGREDIENTS && window.EDIT_INGREDIENTS.length) {
  ingredients = window.EDIT_INGREDIENTS.map(s => s.trim().toLowerCase()).filter(Boolean);
}

function renderTags() {
  tagList.innerHTML = ingredients.map((ing, i) => `
    <span class="ingredient-tag">
      ${ing}
      <button type="button" data-i="${i}" title="Remove">✕</button>
    </span>
  `).join('');
  ingredientsHidden.value = ingredients.join(', ');

  tagList.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      ingredients.splice(+btn.dataset.i, 1);
      renderTags();
    });
  });
}

function addIngredient(val) {
  val.split(',').map(s => s.trim().toLowerCase()).filter(Boolean).forEach(p => {
    if (p && !ingredients.includes(p)) ingredients.push(p);
  });
  ingredientTyping.value = '';
  renderTags();
}

ingredientTyping.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addIngredient(ingredientTyping.value); }
  if (e.key === 'Backspace' && !ingredientTyping.value && ingredients.length) {
    ingredients.pop(); renderTags();
  }
});
ingredientTyping.addEventListener('blur', () => { if (ingredientTyping.value.trim()) addIngredient(ingredientTyping.value); });
tagWrap.addEventListener('click', () => ingredientTyping.focus());

/* Render pre-filled tags immediately */
renderTags();

/* ── Form Submit (handles both create & edit) ── */
const form      = document.getElementById('addRecipeForm');
const submitBtn = document.getElementById('submitBtn');
const btnText   = document.querySelector('.btn-text');
const btnLoad   = document.querySelector('.btn-loading');
const toast     = document.getElementById('toast');

function showToast(msg, ok = true) {
  toast.textContent = msg;
  toast.style.background = ok ? '#6b8c6a' : '#b94040';
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3500);
}

form.addEventListener('submit', async e => {
  e.preventDefault();

  if (!ingredientsHidden.value.trim()) {
    showToast('⚠️ Please add at least one ingredient.', false);
    ingredientTyping.focus();
    return;
  }

  btnText.style.display = 'none';
  btnLoad.style.display = 'inline';
  submitBtn.disabled    = true;

  const formData = new FormData(form);
  const isEdit   = window.EDIT_MODE;
  const recipeId = document.getElementById('recipeId')?.value;

  const url    = isEdit ? `/api/recipes/${recipeId}` : '/api/recipes';
  const method = isEdit ? 'PUT' : 'POST';

  try {
    const res  = await fetch(url, { method, body: formData });
    const data = await res.json();

    if (data.success || data.id) {
      showToast(isEdit ? '✅ Recipe updated!' : '🎉 Recipe published! Redirecting…');
      setTimeout(() => window.location.href = '/', 1600);
    } else {
      showToast('❌ ' + (data.error || 'Something went wrong.'), false);
      btnText.style.display = 'inline';
      btnLoad.style.display = 'none';
      submitBtn.disabled    = false;
    }
  } catch {
    showToast('❌ Network error. Please try again.', false);
    btnText.style.display = 'inline';
    btnLoad.style.display = 'none';
    submitBtn.disabled    = false;
  }
});
