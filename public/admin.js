const API_URL = '/api';
let token = localStorage.getItem('adminToken');

// Единый список фото: { id, type: 'existing'|'new', url, file?, adapted? }
let photoList = [];
let dragIndex = null;

document.addEventListener('DOMContentLoaded', () => {
    initSizesGrid();
    setupFileValidation();
    setupPhotoInput();
    document.getElementById('product-form').addEventListener('submit', handleFormSubmit);
    renderPhotoGrid();
    if (token) showAdminScreen();
});

// --- РАЗМЕРЫ ---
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
        cb.addEventListener('change', function () {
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

// --- АВТОРИЗАЦИЯ ---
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

// --- ВАЛИДАЦИЯ ВИДЕО ---
function setupFileValidation() {
    const videosInput = document.getElementById('p-videos');
    if (videosInput) {
        videosInput.addEventListener('change', function (e) {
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

// --- UZUM-STYLE ЗАГРУЗЧИК ФОТО ---
function setupPhotoInput() {
    const input = document.getElementById('p-photos');
    if (!input) return;
    input.addEventListener('change', async function (e) {
        const files = Array.from(e.target.files || []);
        e.target.value = ''; // сбрасываем, чтобы можно было выбирать новые файлы повторно
        if (!files.length) return;
        await addFilesToPhotoList(files);
    });
}

function showPhotoError(msg) {
    const el = document.getElementById('photo-error');
    if (el) el.textContent = msg || '';
}

const ALLOWED_IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_IMG_EXT = ['.jpg', '.jpeg', '.png', '.webp'];
const MAX_PHOTO_MB = 5;
const MIN_W = 600;
const MIN_H = 800;
const MAX_PHOTOS = 100;

function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => resolve({ img, url });
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Не удалось прочитать изображение')); };
        img.src = url;
    });
}

function cropTo3x4(img) {
    const sw = img.naturalWidth;
    const sh = img.naturalHeight;
    const dstRatio = 3 / 4; // 0.75
    const maxH = 1600;
    const maxCroppedH = Math.min(sh, Math.round(sw / dstRatio));
    let targetH = Math.min(maxH, Math.max(MIN_H, maxCroppedH));
    let targetW = Math.round(targetH * 3 / 4);
    if (targetW < MIN_W) { targetW = MIN_W; targetH = Math.round(MIN_W * 4 / 3); }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);

    const srcRatio = sw / sh;
    let sx = 0, sy = 0, sWidth = sw, sHeight = sh;

    if (srcRatio > dstRatio) {
        // шире, чем 3:4 — режем по бокам
        sWidth = sh * dstRatio;
        sx = (sw - sWidth) / 2;
    } else if (srcRatio < dstRatio) {
        // уже/выше, чем 3:4 — режем снизу, оставляем верх (голову/верх формы)
        sHeight = sw / dstRatio;
        sy = 0;
    }

    ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, targetW, targetH);

    return new Promise(resolve => {
        canvas.toBlob(blob => resolve(blob), 'image/jpeg', 0.92);
    });
}

async function addFilesToPhotoList(files) {
    showPhotoError('');
    const errors = [];

    for (const file of files) {
        if (photoList.length >= MAX_PHOTOS) {
            errors.push('Достигнут лимит фото');
            break;
        }

        const ext = (file.name.match(/\.[^.]+$/) || [''])[0].toLowerCase();
        if (!ALLOWED_IMG_TYPES.includes(file.type) || !ALLOWED_IMG_EXT.includes(ext)) {
            errors.push(`«${file.name}»: неверный формат (нужен JPEG, PNG или WebP)`);
            continue;
        }
        if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
            errors.push(`«${file.name}»: больше ${MAX_PHOTO_MB} МБ`);
            continue;
        }

        let imgObj;
        try {
            imgObj = await loadImageFromFile(file);
        } catch (e) {
            errors.push(`«${file.name}»: не удалось открыть изображение`);
            continue;
        }

        const { img, url: tempUrl } = imgObj;
        const w = img.naturalWidth;
        const h = img.naturalHeight;

        if (w < MIN_W || h < MIN_H) {
            errors.push(`«${file.name}»: слишком маленькое (${w}×${h}). Нужно минимум ${MIN_W}×${MIN_H} (лучше 1080×1440, 3:4)`);
            URL.revokeObjectURL(tempUrl);
            continue;
        }

        const ratio = w / h;
        const targetRatio = 3 / 4;
        let finalFile = file;
        let adapted = false;

        if (Math.abs(ratio - targetRatio) > 0.02) {
            try {
                const blob = await cropTo3x4(img);
                if (blob) {
                    const baseName = file.name.replace(/\.[^.]+$/, '');
                    finalFile = new File([blob], baseName + '.jpg', { type: 'image/jpeg' });
                    adapted = true;
                }
            } catch (e) {
                // если не удалось адаптировать — отклоняем
                errors.push(`«${file.name}»: не удалось адаптировать к 3:4`);
                URL.revokeObjectURL(tempUrl);
                continue;
            }
        }

        URL.revokeObjectURL(tempUrl);

        const previewUrl = URL.createObjectURL(finalFile);
        photoList.push({
            id: 'new-' + Date.now() + '-' + Math.random().toString(36).slice(2),
            type: 'new',
            file: finalFile,
            url: previewUrl,
            adapted
        });
    }

    renderPhotoGrid();
    if (errors.length) {
        showPhotoError(errors.slice(0, 3).join(' | ') + (errors.length > 3 ? ` и ещё ${errors.length - 3}...` : ''));
    }
}

function renderPhotoGrid() {
    const container = document.getElementById('photo-list');
    if (!container) return;
    container.innerHTML = '';

    photoList.forEach((item, idx) => {
        const card = document.createElement('div');
        card.className = 'photo-card';
        card.draggable = true;
        card.dataset.index = idx;

        const mainBadge = idx === 0 ? `<span class="photo-main">Главное</span>` : '';
        const adaptedTitle = item.adapted ? ' title="Пропорции приведены к 3:4 автоматически"' : '';

        card.innerHTML = `
            <span class="photo-index">${idx + 1}</span>
            ${mainBadge}
            <img src="${item.url}" alt="Фото ${idx + 1}"${adaptedTitle}>
            <button type="button" class="photo-del" title="Удалить">×</button>
            <div class="photo-move">
                <button type="button" class="move-left" title="Влево" ${idx === 0 ? 'disabled' : ''}>◀</button>
                <button type="button" class="move-right" title="Вправо" ${idx === photoList.length - 1 ? 'disabled' : ''}>▶</button>
            </div>
        `;

        card.querySelector('.photo-del').addEventListener('click', (e) => {
            e.stopPropagation();
            removePhoto(idx);
        });
        card.querySelector('.move-left').addEventListener('click', (e) => {
            e.stopPropagation();
            movePhoto(idx, -1);
        });
        card.querySelector('.move-right').addEventListener('click', (e) => {
            e.stopPropagation();
            movePhoto(idx, 1);
        });

        card.addEventListener('dragstart', (e) => {
            dragIndex = idx;
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(idx));
        });
        card.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            card.classList.add('dragover');
        });
        card.addEventListener('dragleave', () => card.classList.remove('dragover'));
        card.addEventListener('drop', (e) => {
            e.preventDefault();
            card.classList.remove('dragover');
            const from = dragIndex !== null ? dragIndex : parseInt(e.dataTransfer.getData('text/plain'), 10);
            const to = idx;
            if (!isNaN(from) && from !== to && from >= 0 && from < photoList.length) {
                const [moved] = photoList.splice(from, 1);
                photoList.splice(to, 0, moved);
                dragIndex = null;
                renderPhotoGrid();
            }
        });
        card.addEventListener('dragend', () => { dragIndex = null; card.classList.remove('dragover'); });

        container.appendChild(card);
    });

    // Плитка "+ Добавить фото"
    const addTile = document.createElement('label');
    addTile.className = 'photo-add-tile';
    addTile.htmlFor = 'p-photos';
    addTile.innerHTML = `
        <span class="plus">+</span>
        <span>Добавить фото</span>
        <small>JPEG/PNG/WebP<br>3:4, до ${MAX_PHOTO_MB} МБ</small>
    `;
    container.appendChild(addTile);
}

function removePhoto(index) {
    const item = photoList[index];
    if (item && item.type === 'new' && item.url.startsWith('blob:')) {
        URL.revokeObjectURL(item.url);
    }
    photoList.splice(index, 1);
    renderPhotoGrid();
}

function movePhoto(index, delta) {
    const newIndex = index + delta;
    if (newIndex < 0 || newIndex >= photoList.length) return;
    const [item] = photoList.splice(index, 1);
    photoList.splice(newIndex, 0, item);
    renderPhotoGrid();
}

function clearPhotoList() {
    photoList.forEach(item => {
        if (item.type === 'new' && item.url.startsWith('blob:')) URL.revokeObjectURL(item.url);
    });
    photoList = [];
    renderPhotoGrid();
    showPhotoError('');
}

// --- CRUD ---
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
                ${p.photos && p.photos.length > 1 ? `<p>📷 ${p.photos.length} фото</p>` : ''}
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

    // Фото: план порядка (existing/new) + сами новые файлы
    const plan = [];
    let newIndex = 0;
    photoList.forEach(item => {
        if (item.type === 'existing') {
            plan.push({ type: 'existing', url: item.url });
        } else {
            plan.push({ type: 'new', index: newIndex });
            formData.append('photos', item.file, item.file.name);
            newIndex++;
        }
    });
    formData.append('photoPlan', JSON.stringify(plan));

    // Видео
    const videoInput = document.getElementById('p-videos');
    for (let i = 0; i < videoInput.files.length; i++) {
        formData.append('videos', videoInput.files[i]);
    }

    const url = id ? `${API_URL}/products/${id}` : `${API_URL}/products`;
    const method = id ? 'PUT' : 'POST';

    try {
        const res = await fetch(url, {
            method: method,
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
        });

        if (res.status === 401 || res.status === 403) {
            alert('Сессия истекла. Войдите снова.');
            logout();
            return;
        }
        if (res.ok) {
            alert('Сохранено!');
            resetForm();
            loadProducts();
        } else {
            const data = await res.json();
            alert(data.error || 'Ошибка сохранения');
        }
    } catch (err) {
        alert('Ошибка сервера при сохранении');
    }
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

    // Загружаем существующие фото
    photoList.forEach(item => {
        if (item.type === 'new' && item.url.startsWith('blob:')) URL.revokeObjectURL(item.url);
    });
    photoList = (p.photos || []).map((url, i) => ({
        id: 'ex-' + Date.now() + '-' + i + '-' + Math.random().toString(36).slice(2),
        type: 'existing',
        url
    }));
    renderPhotoGrid();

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
    clearPhotoList();
}