const API_URL = '/api';
let token = localStorage.getItem('adminToken');

document.addEventListener('DOMContentLoaded', () => {
    initSizesGrid();
    setupFileValidation();
    document.getElementById('product-form').addEventListener('submit', handleFormSubmit);
    if (token) showAdminScreen();
});

function initSizesGrid() {
    const container = document.getElementById('sizes-grid');
    if (!container) return;
    container.innerHTML = '';
    for (let s = 42; s <= 60; s += 2) {
        const row = document.createElement('div');
        row.className = 'size-row';
        row.innerHTML = `
            <label><input type="checkbox" class="size-check" data-size="${s}"> ${s}</label>
            <input type="number" class="size-qty" data-size="${s}" min="0" value="0" disabled>
        `;
        container.appendChild(row);
    }
    container.querySelectorAll('.size-check').forEach(cb => {
        cb.addEventListener('change', function() {
            const qtyInput = container.querySelector(`.size-qty[data-size="${this.dataset.size}"]`);
            if (qtyInput) {
                qtyInput.disabled = !this.checked;
                if (this.checked && qtyInput.value === '0') qtyInput.value = '1';
            }
        });
    });
}

function getSizesFromUI() {
    const sizes = {};
    document.querySelectorAll('.size-check').forEach(cb => {
        if (cb.checked) {
            const size = cb.dataset.size;
            const qtyInput = document.querySelector(`.size-qty[data-size="${size}"]`);
            sizes[size] = parseInt(qtyInput.value) || 0;
        }
    });
    return sizes;
}

function setSizesToUI(sizes) {
    document.querySelectorAll('.size-check').forEach(cb => {
        const size = cb.dataset.size;
        const qtyInput = document.querySelector(`.size-qty[data-size="${size}"]`);
        if (sizes && sizes[size] !== undefined) {
            cb.checked = true;
            qtyInput.disabled = false;
            qtyInput.value = sizes[size];
        } else {
            cb.checked = false;
            qtyInput.disabled = true;
            qtyInput.value = 0;
        }
    });
}

async function login() {
    const password = document.getElementById('password-input').value;
    const errorEl = document.getElementById('login-error');
    if (!password) { errorEl.textContent = 'Введите пароль!'; return; }
    try {
        const res = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password })
        });
        const text = await res.text();
        let data;
        try { data = JSON.parse(text); } catch (e) {
            throw new Error('Сервер вернул неверный ответ. Проверьте, запущен ли Node.js.');
        }
        if (res.ok) {
            token = data.token;
            localStorage.setItem('adminToken', token);
            showAdminScreen();
        } else {
            errorEl.textContent = data.error || 'Неверный пароль';
        }
    } catch (err) {
        errorEl.textContent = err.message || 'Сервер не отвечает.';
    }
}

function logout() {
    token = null;
    localStorage.removeItem('adminToken');
    document.getElementById('admin-screen').classList.remove('active');
    document.getElementById('login-screen').classList.add('active');
    document.getElementById('password-input').value = '';
    document.getElementById('login-error').textContent = '';
}

function showAdminScreen() {
    document.getElementById('login-screen').classList.remove('active');
    document.getElementById('admin-screen').classList.add('active');
    loadProducts();
}

function setupFileValidation() {
    const photosInput = document.getElementById('p-photos');
    const videosInput = document.getElementById('p-videos');
    if (photosInput) {
        photosInput.addEventListener('change', function(e) {
            const files = e.target.files;
            const errorEl = document.getElementById('photo-error');
            errorEl.textContent = '';
            if (files.length > 100) { errorEl.textContent = 'Максимум 100 фото!'; e.target.value = ''; return; }
            const allowed = ['image/jpeg', 'image/png', 'image/webp'];
            for (let file of files) {
                if (!allowed.includes(file.type)) { errorEl.textContent = 'Только JPEG, PNG, WebP!'; e.target.value = ''; return; }
                if (file.size > 10 * 1024 * 1024) { errorEl.textContent = 'Файл больше 10 МБ!'; e.target.value = ''; return; }
            }
        });
    }
    if (videosInput) {
        videosInput.addEventListener('change', function(e) {
            const files = e.target.files;
            const errorEl = document.getElementById('video-error');
            errorEl.textContent = '';
            if (files.length > 2) { errorEl.textContent = 'Максимум 2 видео!'; e.target.value = ''; return; }
            const allowed = ['video/mp4', 'video/webm'];
            for (let file of files) {
                if (!allowed.includes(file.type)) { errorEl.textContent = 'Только MP4, WebM!'; e.target.value = ''; return; }
            }
        });
    }
}

async function loadProducts() {
    try {
        const res = await fetch(`${API_URL}/products`);
        const products = await res.json();
        renderProductList(products);
    } catch (err) { console.error('Ошибка загрузки:', err); }
}

function renderProductList(products) {
    const container = document.getElementById('products-list');
    container.innerHTML = '';
    if (products.length === 0) { container.innerHTML = '<p style="text-align:center; color:#888;">Товаров нет</p>'; return; }
    products.forEach(p => {
        const item = document.createElement('div');
        item.className = 'product-item';
        const imgSrc = (p.photos && p.photos[0]) || p.img || 'https://via.placeholder.com/60';
        item.innerHTML = `
            <img src="${imgSrc}" alt="">
            <div class="product-info">
                <h4>${p.name}</h4>
                <p>${p.price.toLocaleString('ru-RU')} UZS</p>
            </div>
            <div class="product-actions">
                <button class="btn-edit" onclick="editProduct('${p.id}')">Ред.</button>
                <button class="btn-delete" onclick="deleteProduct('${p.id}')">Удал.</button>
            </div>
        `;
        container.appendChild(item);
    });
}

async function handleFormSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('product-id').value;
    const formData = new FormData();
    formData.append('name', document.getElementById('p-name').value);
    formData.append('price', document.getElementById('p-price').value);
    formData.append('description', document.getElementById('p-desc').value);
    formData.append('category', document.getElementById('p-category').value);
    formData.append('gender', document.getElementById('p-gender').value);
    formData.append('sizes', JSON.stringify(getSizesFromUI()));
    const colors = document.getElementById('p-colors').value.split(',').map(c => c.trim()).filter(c => c);
    formData.append('colors', JSON.stringify(colors));
    const photoInput = document.getElementById('p-photos');
    for (let i = 0; i < photoInput.files.length; i++) formData.append('photos', photoInput.files[i]);
    const videoInput = document.getElementById('p-videos');
    for (let i = 0; i < videoInput.files.length; i++) formData.append('videos', videoInput.files[i]);

    const url = id ? `${API_URL}/products/${id}` : `${API_URL}/products`;
    const method = id ? 'PUT' : 'POST';
    try {
        const res = await fetch(url, {
            method: method,
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
        });
        if (res.status === 401 || res.status === 403) { alert('Сессия истекла. Войдите снова.'); logout(); return; }
        if (res.ok) {
            alert('Сохранено!');
            resetForm();
            loadProducts();
        } else {
            const data = await res.json();
            alert(data.error || 'Ошибка сохранения');
        }
    } catch (err) { alert('Ошибка сервера при сохранении'); }
}

async function editProduct(id) {
    const res = await fetch(`${API_URL}/products`);
    const products = await res.json();
    const p = products.find(item => item.id === id);
    if (!p) return;
    document.getElementById('product-id').value = p.id;
    document.getElementById('p-name').value = p.name;
    document.getElementById('p-price').value = p.price;
    document.getElementById('p-desc').value = p.description || '';
    document.getElementById('p-category').value = p.category;
    document.getElementById('p-gender').value = p.gender;
    setSizesToUI(p.sizes);
    document.getElementById('p-colors').value = (p.colors || []).join(', ');
    document.getElementById('form-title').textContent = 'Редактировать товар';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deleteProduct(id) {
    if (!confirm('Удалить этот товар?')) return;
    const res = await fetch(`${API_URL}/products/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.status === 401 || res.status === 403) { alert('Сессия истекла'); logout(); return; }
    if (res.ok) loadProducts();
}

function resetForm() {
    document.getElementById('product-form').reset();
    document.getElementById('product-id').value = '';
    document.getElementById('form-title').textContent = 'Добавить товар';
    document.getElementById('photo-error').textContent = '';
    document.getElementById('video-error').textContent = '';
    document.querySelectorAll('.size-check').forEach(cb => { cb.checked = false; });
    document.querySelectorAll('.size-qty').forEach(inp => { inp.disabled = true; inp.value = 0; });
}