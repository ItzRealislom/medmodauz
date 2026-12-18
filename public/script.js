// --- 1. ГЕНЕРАТОР РАЗМЕРОВ (42-60) ---
function generateSizes(stockLevel) {
    const sizes = {};
    for (let i = 42; i <= 60; i += 2) {
        sizes[i] = Math.floor(Math.random() * (stockLevel + 1));
    }
    return sizes;
}

// --- 2. ТОВАРЫ ---
let products = [];
let currentModalProductId = null;
let currentModalPhotoIdx = 0;

async function loadProductsFromServer() {
    try {
        const res = await fetch('/api/products');
        products = await res.json();
        renderProducts(products);
    } catch (err) {
        console.error('Ошибка загрузки товаров', err);
    }
}

document.addEventListener('DOMContentLoaded', loadProductsFromServer);

// --- 3. UZUM СТАТИСТИКА ---
const uzumStats = { orders: 348, rating: "4.7", reviews: 79 };
function loadUzumStats() {
    const orderEl = document.getElementById('uzum-orders');
    const ratingEl = document.getElementById('uzum-rating');
    const reviewsEl = document.getElementById('uzum-reviews');
    if (orderEl && ratingEl && reviewsEl) {
        orderEl.textContent = uzumStats.orders;
        ratingEl.textContent = uzumStats.rating;
        reviewsEl.textContent = uzumStats.reviews;
    }
}
document.addEventListener('DOMContentLoaded', loadUzumStats);

// --- 4. ПАДАЮЩИЕ ЛИСТЬЯ ---
const themeEmojis = {
    autumn: ['🍁', '🍂', '🍃'],
    winter: ['❄️', '❅', '❆'],
    spring: ['🌸', '🌺', '🌼'],
    summer: ['☀️', '🌻', '🌴']
};

function createLeaves(theme) {
    const container = document.getElementById('leaves-container');
    container.innerHTML = '';
    const emojis = themeEmojis[theme] || themeEmojis.autumn;
    const count = 25;
    for (let i = 0; i < count; i++) {
        const leaf = document.createElement('div');
        leaf.className = 'leaf';
        leaf.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        leaf.style.left = Math.random() * 100 + 'vw';
        leaf.style.fontSize = (Math.random() * 20 + 15) + 'px';
        leaf.style.animationDuration = (Math.random() * 5 + 5) + 's';
        leaf.style.animationDelay = (Math.random() * 5) + 's';
        container.appendChild(leaf);
    }
}

function changeTheme() {
    const theme = document.getElementById('theme-select').value;
    document.body.setAttribute('data-theme', theme);
    createLeaves(theme);
    localStorage.setItem('medmoda-theme', theme);
}

document.addEventListener('DOMContentLoaded', () => {
    const savedTheme = localStorage.getItem('medmoda-theme') || 'autumn';
    document.getElementById('theme-select').value = savedTheme;
    document.body.setAttribute('data-theme', savedTheme);
    createLeaves(savedTheme);
});

// --- 5. РЕНДЕР ТОВАРОВ (ИСПРАВЛЕНЫ ФОТО И 3:4) ---
function renderProducts(productsToRender) {
    const container = document.getElementById('products-container');
    const noMsg = document.getElementById('no-products-msg');
    container.innerHTML = "";

    if (productsToRender.length === 0) {
        noMsg.style.display = "block";
        return;
    }
    noMsg.style.display = "none";

    productsToRender.forEach(product => {
        const sizes = product.sizes || {};
        const totalStock = Object.values(sizes).reduce((a, b) => a + b, 0);

        const photos = (product.photos && product.photos.length)
            ? product.photos
            : (product.img ? [product.img] : []);
        const firstPhoto = photos[0] || 'https://via.placeholder.com/600x800?text=Нет+фото';
        const firstVideo = (product.videos && product.videos[0]) || product.video;

        let stockBadge = '';
        if (totalStock === 0) {
            stockBadge = `<span class="badge out-of-stock">Нет в наличии</span>`;
        } else if (totalStock <= 5) {
            stockBadge = `<span class="badge low-stock">Осталось мало (${totalStock})</span>`;
        } else {
            stockBadge = `<span class="badge in-stock">В наличии</span>`;
        }

        let sizeOptions = '';
        const sizeKeys = Object.keys(sizes).sort((a, b) => {
            const numA = parseInt(a), numB = parseInt(b);
            if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
            return a.localeCompare(b);
        });
        for (const size of sizeKeys) {
            const qty = sizes[size];
            sizeOptions += `<option value="${size}" ${qty === 0 ? 'disabled' : ''}>${size} ${qty === 0 ? '(Нет)' : ''}</option>`;
        }

        const card = document.createElement('div');
        card.className = 'product-card animate-on-scroll show';
        card.innerHTML = `
            <div class="card-media" onclick="openProductModal('${product.id}')" title="Нажмите, чтобы посмотреть все фото">
                <img src="${firstPhoto}" alt="${product.name}" loading="lazy" onerror="this.src='https://via.placeholder.com/600x800?text=Нет+фото'">
                ${photos.length > 1 ? `<span class="photo-count">📷 ${photos.length}</span>` : ''}
                ${stockBadge}
                ${firstVideo ? `<button class="btn-video" onclick="event.stopPropagation(); alert('Видео: ${firstVideo}')">▶ Смотреть видео</button>` : ''}
            </div>
            <h3>${product.name}</h3>
            <p class="price">${product.price.toLocaleString('ru-RU')} UZS</p>
            <div class="selectors">
                <select id="size-${product.id}" class="select-size">
                    <option value="" disabled selected>Размер</option>
                    ${sizeOptions}
                </select>
                <select id="color-${product.id}" class="select-color">
                    <option value="Белый">Цвет: Белый</option>
                    <option value="Голубой">Цвет: Голубой</option>
                    <option value="Зеленый">Цвет: Зеленый</option>
                    <option value="Розовый">Цвет: Розовый</option>
                    <option value="Бордовый">Цвет: Бордовый</option>
                </select>
            </div>
            <button class="btn" onclick="addToCart(${product.id}, '${product.name.replace(/'/g, "\\'")}', ${product.price})" data-btn="buy" ${totalStock === 0 ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : ''}>
                ${totalStock === 0 ? 'Нет в наличии' : 'В корзину'}
            </button>
        `;
        container.appendChild(card);
    });
}

// --- МОДАЛЬНОЕ ОКНО ТОВАРА (UZUM-STYLE ГАЛЕРЕЯ) ---
function getModalElement() {
    let modal = document.getElementById('product-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'product-modal';
        modal.className = 'product-modal';
        modal.innerHTML = `<div class="product-modal-content" id="product-modal-content"></div>`;
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeProductModal();
        });
        document.body.appendChild(modal);
    }
    return modal;
}

function openProductModal(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    currentModalProductId = productId;
    currentModalPhotoIdx = 0;
    const modal = getModalElement();
    modal.classList.add('open');
    renderProductModal();
    document.body.style.overflow = 'hidden';
}

function closeProductModal() {
    const modal = document.getElementById('product-modal');
    if (modal) modal.classList.remove('open');
    document.body.style.overflow = '';
    currentModalProductId = null;
}

function renderProductModal() {
    const product = products.find(p => p.id === currentModalProductId);
    if (!product) return;

    const photos = (product.photos && product.photos.length)
        ? product.photos
        : (product.img ? [product.img] : ['https://via.placeholder.com/600x800?text=Нет+фото']);
    if (currentModalPhotoIdx >= photos.length) currentModalPhotoIdx = 0;
    const mainPhoto = photos[currentModalPhotoIdx];

    const sizes = product.sizes || {};
    const totalStock = Object.values(sizes).reduce((a, b) => a + b, 0);
    let sizeOptions = '<option value="" disabled selected>Размер</option>';
    Object.keys(sizes).sort((a, b) => parseInt(a) - parseInt(b)).forEach(size => {
        const qty = sizes[size];
        sizeOptions += `<option value="${size}" ${qty === 0 ? 'disabled' : ''}>${size} ${qty === 0 ? '(Нет)' : ''}</option>`;
    });

    const colors = (product.colors && product.colors.length)
        ? product.colors
        : ['Белый', 'Голубой', 'Зеленый', 'Розовый', 'Бордовый'];
    const colorOptions = colors.map(c => `<option value="${c}">Цвет: ${c}</option>`).join('');

    const thumbsHtml = photos.length > 1 ? `
        <div class="modal-thumbs">
            ${photos.map((url, i) => `
                <img src="${url}" class="modal-thumb ${i === currentModalPhotoIdx ? 'active' : ''}" onclick="setModalPhoto(${i})" alt="">
            `).join('')}
        </div>
    ` : '';

    const content = document.getElementById('product-modal-content');
    content.innerHTML = `
        <button class="modal-close" onclick="closeProductModal()">×</button>
        <div class="modal-gallery">
            <div class="modal-main-wrap">
                ${photos.length > 1 ? `<button class="modal-arrow left" onclick="setModalPhoto(${currentModalPhotoIdx - 1})">‹</button>` : ''}
                <img src="${mainPhoto}" class="modal-main-img" alt="${product.name}">
                ${photos.length > 1 ? `<button class="modal-arrow right" onclick="setModalPhoto(${currentModalPhotoIdx + 1})">›</button>` : ''}
            </div>
            ${thumbsHtml}
        </div>
        <div class="modal-info">
            <h2>${product.name}</h2>
            <p class="modal-price">${product.price.toLocaleString('ru-RU')} UZS</p>
            ${product.description ? `<p class="modal-desc">${product.description}</p>` : ''}
            <div class="modal-selectors">
                <select id="modal-size-${product.id}" class="select-size">${sizeOptions}</select>
                <select id="modal-color-${product.id}" class="select-color">${colorOptions}</select>
            </div>
            <button class="btn modal-add-btn" onclick="addToCartFromModal('${product.id}')" ${totalStock === 0 ? 'disabled style="opacity:0.5;cursor:not-allowed"' : ''}>
                ${totalStock === 0 ? 'Нет в наличии' : 'В корзину'}
            </button>
        </div>
    `;
}

function setModalPhoto(index) {
    const product = products.find(p => p.id === currentModalProductId);
    if (!product) return;
    const photos = (product.photos && product.photos.length)
        ? product.photos
        : (product.img ? [product.img] : []);
    if (!photos.length) return;
    currentModalPhotoIdx = (index + photos.length) % photos.length;
    renderProductModal();
}

function addToCartFromModal(productId) {
    const product = products.find(p => p.id === String(productId));
    if (!product) return;
    const sizeSelect = document.getElementById(`modal-size-${product.id}`);
    const colorSelect = document.getElementById(`modal-color-${product.id}`);
    if (!sizeSelect || !sizeSelect.value) {
        alert('Пожалуйста, выберите размер!');
        if (sizeSelect) sizeSelect.focus();
        return;
    }
    const size = sizeSelect.value;
    const color = colorSelect ? colorSelect.value : 'Белый';
    const existing = cart.find(item => item.id === product.id && item.size === size && item.color === color);
    if (existing) existing.qty += 1;
    else cart.push({ id: product.id, name: product.name, price: product.price, size, color, qty: 1 });
    updateCartUI();
    alert('Товар добавлен в корзину!');
}

// --- 6. ФИЛЬТРАЦИЯ ---
function applyFilters() {
    const gender = document.getElementById('filter-gender').value;
    const category = document.getElementById('filter-category').value;
    const size = document.getElementById('filter-size').value;
    const minPrice = parseInt(document.getElementById('filter-min-price').value) || 0;
    const maxPrice = parseInt(document.getElementById('filter-max-price').value) || 9999999;

    const filtered = products.filter(p => {
        const matchGender = gender === 'all' || p.gender === gender || p.gender === 'unisex';
        const matchCategory = category === 'all' || p.category === category;
        const matchPrice = p.price >= minPrice && p.price <= maxPrice;
        let matchSize = true;
        if (size !== 'all') {
            matchSize = p.sizes && p.sizes[size] !== undefined && p.sizes[size] > 0;
        }
        return matchGender && matchCategory && matchPrice && matchSize;
    });
    renderProducts(filtered);
}

// --- 7. КОРЗИНА ---
let cart = [];
function toggleCart() { document.getElementById('cart-modal').classList.toggle('open'); }

function addToCart(id, name, price) {
    const sizeSelect = document.getElementById(`size-${id}`);
    const size = sizeSelect ? sizeSelect.value : '';
    if (!size) {
        alert("Пожалуйста, выберите размер!");
        if (sizeSelect) sizeSelect.focus();
        return;
    }
    const colorSelect = document.getElementById(`color-${id}`);
    const color = colorSelect ? colorSelect.value : 'Белый';
    const existing = cart.find(item => item.id === id && item.size === size && item.color === color);
    if (existing) existing.qty += 1;
    else cart.push({ id, name, price, size, color, qty: 1 });
    updateCartUI();

    const btn = event && event.target ? event.target : null;
    if (btn) {
        const oldText = btn.textContent;
        btn.textContent = "✔ Добавлено";
        btn.style.background = "#28a745";
        setTimeout(() => { btn.textContent = oldText; btn.style.background = ""; }, 1500);
    }
}

function removeFromCart(id, size, color) {
    cart = cart.filter(item => !(item.id === id && item.size === size && item.color === color));
    updateCartUI();
}

function updateCartUI() {
    const cartItems = document.getElementById('cart-items');
    let total = 0, count = 0;
    cartItems.innerHTML = "";
    cart.forEach(item => {
        total += item.price * item.qty;
        count += item.qty;
        cartItems.innerHTML += `
            <div class="cart-item">
                <div class="cart-item-info">
                    <h4>${item.name}</h4>
                    <p style="font-size: 12px; color: #666; margin-bottom: 5px;">Размер: ${item.size} | Цвет: ${item.color}</p>
                    <p>${item.qty} шт. x ${item.price.toLocaleString('ru-RU')} UZS</p>
                </div>
                <button class="remove-btn" onclick="removeFromCart(${item.id}, '${item.size}', '${item.color}')">✖</button>
            </div>
        `;
    });
    document.getElementById('cart-count').textContent = count;
    document.getElementById('cart-total-price').textContent = total.toLocaleString('ru-RU');
}

function checkoutTelegram() {
    if (cart.length === 0) return alert("Корзина пуста!");
    let msg = "Здравствуйте! Хочу сделать заказ с сайта MedModa:\n\n";
    let sum = 0;
    cart.forEach((item, i) => {
        msg += `${i + 1}. ${item.name} (Размер: ${item.size}, Цвет: ${item.color}) — ${item.qty} шт. (${item.price.toLocaleString('ru-RU')} UZS)\n`;
        sum += item.price * item.qty;
    });
    msg += `\nИтого: ${sum.toLocaleString('ru-RU')} UZS.\nЖду обратной связи!`;
    window.open(`https://t.me/Azamjanovna_Fotima?text=${encodeURIComponent(msg)}`, '_blank');
}

// --- 8. АНИМАЦИЯ ПРИ СКРОЛЛЕ ---
const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => { if (entry.isIntersecting) entry.target.classList.add('show'); });
}, { threshold: 0.1 });
document.querySelectorAll('.animate-on-scroll').forEach(el => observer.observe(el));

// --- 9. МУЛЬТИЯЗЫЧНОСТЬ ---
const translations = {
    ru: {
        nav_home: "Главная", nav_about: "О нас", nav_uzum: "На Uzum", nav_products: "Каталог", nav_contacts: "Контакты",
        hero_title: "Медицинская одежда европейского уровня",
        hero_subtitle: "Частная компания «Muzex group» более 20 лет производит профессиональную экипировку премиум-класса.",
        hero_btn: "Перейти к покупкам",
        badge_new: "Новая коллекция 2026",
        badge_uzum: "Рейтинг на Uzum: 4.7",
        uzum_title: "Нам доверяют на Uzum Market",
        uzum_orders: "Заказов", uzum_rating: "Рейтинг (★)", uzum_reviews: "Отзывов",
        uzum_link: "Перейти в наш магазин на Uzum",
        adv_title: "Почему выбирают нас",
        adv_1_title: "Европейский стиль", adv_1_desc: "Используем высококачественные материалы и передовые лекала. Наша форма подчеркивает статус.",
        adv_2_title: "Опыт с 2005 года", adv_2_desc: "Уже более 20 лет мы являемся одним из крупнейших производителей медицинской одежды в Узбекистане.",
        adv_3_title: "Международное доверие", adv_3_desc: "Экспортируем продукцию в Казахстан, Туркменистан, Таджикистан и Кыргызстан.",
        adv_4_title: "Широкий ассортимент", adv_4_desc: "Кроме униформы производим: постельное белье, сумки, футболки, жилетки и полотенца.",
        about_title: "О компании MuzEX Group", clients_title: "Наши крупные клиенты и партнеры:",
        products_title: "Каталог товаров", filter_title: "Фильтр:", filter_btn: "Применить",
        filter_gender_all: "Все (Пол)", filter_gender_female: "Женщинам", filter_gender_male: "Мужчинам", filter_gender_unisex: "Унисекс",
        filter_cat_all: "Все категории", filter_cat_robe: "Халаты", filter_cat_suit: "Костюмы", filter_cat_hat: "Шапочки", filter_cat_shoes: "Обувь",
        filter_size_all: "Все размеры",
        contacts_title: "Свяжитесь с нами", btn_buy: "В корзину", cart_title: "Ваша корзина", cart_checkout: "Оформить заказ",
        about_text: `Частная компания <b>«Muzex group»</b> более 20 лет (с 2005 года) является производителем профессиональной высококачественной медицинской одежды европейского уровня. В частности: халаты, костюмы, хирургическая форма, головные уборы, обувь медицинская и др.<br><br>
        Кроме того, по заказу мы производим постельное бельё, сумки рекламные (тканевые и кожаные с брендом), футболки, жилетки плащевые, полотенца с логотипом фирмы и т.п.<br><br>
        Мы осуществляем экспорт своей продукции в Казахстан, Туркменистан, Таджикистан и Кыргызстан.`
    },
    uz: {
        nav_home: "Asosiy", nav_about: "Biz haqimizda", nav_uzum: "Uzum'da", nav_products: "Katalog", nav_contacts: "Aloqa",
        hero_title: "Yevropa darajasidagi tibbiyot kiyimlari",
        hero_subtitle: "«Muzex group» xususiy kompaniyasi 20 yildan ortiq vaqt davomida premium darajadagi maxsus kiyimlarni ishlab chiqarmoqda.",
        hero_btn: "Xarid qilish",
        badge_new: "Yangi kolleksiya 2026",
        badge_uzum: "Uzum'dagi reyting: 4.7",
        uzum_title: "Uzum Market'da bizga ishonishadi",
        uzum_orders: "Buyurtmalar", uzum_rating: "Reyting (★)", uzum_reviews: "Sharhlar",
        uzum_link: "Uzum'dagi do'konimizga o'ting",
        adv_title: "Nima uchun bizni tanlashadi",
        adv_1_title: "Yevropa uslubi", adv_1_desc: "Yuqori sifatli materiallardan foydalanamiz. Bizning forma maqomni ta'kidlaydi.",
        adv_2_title: "2005 yildan tajriba", adv_2_desc: "20 yildan ortiq vaqtdan beri O'zbekistondagi eng yirik ishlab chiqaruvchilardanmiz.",
        adv_3_title: "Xalqaro ishonch", adv_3_desc: "Qozog'iston, Turkmaniston, Tojikiston va Qirg'izistonga eksport qilamiz.",
        adv_4_title: "Keng assortiment", adv_4_desc: "Kiyimlardan tashqari choyshablar, sumkalar, futbolkalar va sochiqlar ishlab chiqaramiz.",
        about_title: "MuzEX Group kompaniyasi", clients_title: "Bizning yirik mijozlarimiz:",
        products_title: "Mahsulotlar katalogi", filter_title: "Filtr:", filter_btn: "Qo'llash",
        filter_gender_all: "Barchasi", filter_gender_female: "Ayollar uchun", filter_gender_male: "Erkaklar uchun", filter_gender_unisex: "Uniseks",
        filter_cat_all: "Barcha toifalar", filter_cat_robe: "Xalatlar", filter_cat_suit: "Kostyumlar", filter_cat_hat: "Qalpog'lar", filter_cat_shoes: "Oyoq kiyim",
        filter_size_all: "Barcha o'lchamlar",
        contacts_title: "Biz bilan bog'laning", btn_buy: "Savatchaga", cart_title: "Savatcha", cart_checkout: "Buyurtma berish",
        about_text: `<b>«Muzex group»</b> kompaniyasi 20 yildan ortiq (2005 yildan) tajribaga ega bo'lib, xalatlar, kostyumlar, xirurgik formalar va boshqa tibbiyot kiyimlarini ishlab chiqaradi.<br><br>
        Shuningdek, buyurtma asosida choyshablar, reklama sumkalari, futbolkalar va logotipli sochiqlar tayyorlaymiz.<br><br>
        Mahsulotlarimizni Qozog'iston, Turkmaniston, Tojikiston va Qirg'izistonga eksport qilamiz.`
    },
    en: {
        nav_home: "Home", nav_about: "About Us", nav_uzum: "On Uzum", nav_products: "Catalog", nav_contacts: "Contacts",
        hero_title: "European Level Medical Clothing",
        hero_subtitle: "Muzex group has been producing premium professional workwear for over 20 years.",
        hero_btn: "Shop Now",
        badge_new: "New Collection 2026",
        badge_uzum: "Uzum Rating: 4.7",
        uzum_title: "Trusted on Uzum Market",
        uzum_orders: "Orders", uzum_rating: "Rating (★)", uzum_reviews: "Reviews",
        uzum_link: "Visit Our Uzum Store",
        adv_title: "Why Choose Us",
        adv_1_title: "European Style", adv_1_desc: "We use high-quality materials and modern patterns. Our uniforms emphasize status.",
        adv_2_title: "Experience since 2005", adv_2_desc: "For over 20 years, we have been one of the largest manufacturers in Uzbekistan.",
        adv_3_title: "International Trust", adv_3_desc: "We export to Kazakhstan, Turkmenistan, Tajikistan, and Kyrgyzstan.",
        adv_4_title: "Wide Range", adv_4_desc: "Besides uniforms, we produce bed linen, bags, t-shirts, and towels.",
        about_title: "About MuzEX Group", clients_title: "Our Major Clients:",
        products_title: "Product Catalog", filter_title: "Filter:", filter_btn: "Apply",
        filter_gender_all: "All (Gender)", filter_gender_female: "Women", filter_gender_male: "Men", filter_gender_unisex: "Unisex",
        filter_cat_all: "All Categories", filter_cat_robe: "Robes", filter_cat_suit: "Suits", filter_cat_hat: "Hats", filter_cat_shoes: "Shoes",
        filter_size_all: "All Sizes",
        contacts_title: "Contact Us", btn_buy: "Add to Cart", cart_title: "Your Cart", cart_checkout: "Checkout",
        about_text: `The private company <b>"Muzex group"</b> has been producing professional medical clothing of European standards for over 20 years (since 2005). Specifically: robes, suits, surgical uniforms, hats, shoes, etc.<br><br>
        Additionally, we custom-make bed linens, promotional bags, t-shirts, vests, and branded towels.<br><br>
        We export our products to Kazakhstan, Turkmenistan, Tajikistan, and Kyrgyzstan.`
    }
};

function changeLanguage() {
    const lang = document.getElementById('lang-select').value;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (translations[lang][key] && !el.children.length) el.textContent = translations[lang][key];
    });
    const aboutEl = document.getElementById('about-text');
    if (aboutEl) aboutEl.innerHTML = translations[lang].about_text;
    document.querySelectorAll('[data-btn="buy"]').forEach(btn => {
        if (btn.textContent !== "✔ Добавлено" && !btn.disabled) btn.textContent = translations[lang].btn_buy;
    });
}