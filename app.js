import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getFirestore, collection, addDoc, getDocs, onSnapshot, 
    query, where, doc, getDoc, orderBy 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// --- REPLACE WITH YOUR FIREBASE CONFIG ---
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_AUTH_DOMAIN",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_STORAGE_BUCKET",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId: "YOUR_APP_ID"
};

// --- Firebase Initializer with Demo Fallback ---
let db;
let isDemoMode = false;

try {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
} catch (e) {
    console.warn("Firebase failed to load. Entering Demo Mode.");
    isDemoMode = true;
}

// Mock Data for Demo
const mockData = {
    settings: { shopName: 'بقالة خالد (تجريبي)' },
    categories: [{ name: 'خضروات' }, { name: 'فواكه' }, { name: 'مخبوزات' }],
    products: [
        { id: '1', name: 'خيار طازج', price: '0.500', category: 'خضروات', image: 'https://images.unsplash.com/photo-1449333256619-d205521e1029?w=400' },
        { id: '2', name: 'تفاح أحمر', price: '1.200', category: 'فواكه', image: 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400' }
    ]
};

// State
let allProducts = [];
let cart = [];
let currentUser = JSON.parse(localStorage.getItem('groceryUser')) || null;

// Initialization
window.addEventListener('load', () => {
    checkUser();
    loadStoreSettings();
    loadCategories();
    loadProducts();
    if (currentUser) {
        listenToMyOrders();
    }
});

// 1. User Management
function checkUser() {
    if (currentUser) {
        document.getElementById('onboarding').style.display = 'none';
        document.getElementById('store-content').style.display = 'block';
        document.getElementById('userName').innerText = currentUser.name;
    }
}

window.saveUser = () => {
    const name = document.getElementById('regName').value;
    const phone = document.getElementById('regPhone').value;
    const address = document.getElementById('regAddress').value;

    if (!name || !phone || !address) return alert('يرجى إكمال جميع الحقول');

    const user = { name, phone, address };
    localStorage.setItem('groceryUser', JSON.stringify(user));
    currentUser = user;
    location.reload();
};

// 2. Load Store Data
async function loadStoreSettings() {
    if (isDemoMode) {
        document.getElementById('shopName').innerText = mockData.settings.shopName;
        document.title = mockData.settings.shopName + ' - تسوق الآن';
        return;
    }
    const docRef = doc(db, "settings", "admin");
    onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
            const name = docSnap.data().shopName;
            document.getElementById('shopName').innerText = name;
            document.title = name + ' - تسوق الآن';
        }
    });
}

async function loadCategories() {
    if (isDemoMode) {
        renderCategories(mockData.categories);
        return;
    }
    onSnapshot(collection(db, "categories"), (snapshot) => {
        const cats = [];
        snapshot.forEach(docSnap => cats.push(docSnap.data()));
        renderCategories(cats);
    });
}

function renderCategories(cats) {
    const catTabs = document.getElementById('categoryTabs');
    catTabs.innerHTML = '<div class="category-pill active" onclick="filterCategory(\'الكل\')">الكل</div>';
    cats.forEach(cat => {
        const pill = document.createElement('div');
        pill.className = 'category-pill';
        pill.innerText = cat.name;
        pill.onclick = () => filterCategory(cat.name);
        catTabs.appendChild(pill);
    });
}

async function loadProducts() {
    if (isDemoMode) {
        allProducts = mockData.products;
        displayProducts(allProducts);
        return;
    }
    onSnapshot(collection(db, "products"), (snapshot) => {
        allProducts = [];
        snapshot.forEach(docSnap => {
            allProducts.push({ id: docSnap.id, ...docSnap.data() });
        });
        displayProducts(allProducts);
    });
}

function displayProducts(products) {
    const display = document.getElementById('productsDisplay');
    display.innerHTML = '';
    products.forEach(p => {
        const card = document.createElement('div');
        card.className = 'product-card animate-up';
        card.innerHTML = `
            <img src="${p.image || 'https://via.placeholder.com/150'}" class="product-img">
            <div style="font-weight:600;">${p.name}</div>
            <div class="product-price">${p.price} ر.ع</div>
            <button class="add-btn" onclick="addToCart('${p.id}')">
                <i class="fas fa-plus"></i>
            </button>
        `;
        display.appendChild(card);
    });
}

window.filterCategory = (catName) => {
    document.querySelectorAll('.category-pill').forEach(p => {
        p.classList.remove('active');
        if (p.innerText === catName) p.classList.add('active');
    });

    if (catName === 'الكل') {
        displayProducts(allProducts);
    } else {
        const filtered = allProducts.filter(p => p.category === catName);
        displayProducts(filtered);
    }
};

// Search Logic
document.getElementById('productSearch').addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();
    const filtered = allProducts.filter(p => 
        p.name.toLowerCase().includes(term) || 
        p.category.toLowerCase().includes(term)
    );
    displayProducts(filtered);
});

// 3. Cart Logic
window.addToCart = (id) => {
    const p = allProducts.find(item => item.id === id);
    cart.push(p);
    updateCartUI();
};

function updateCartUI() {
    document.getElementById('cartCount').innerText = cart.length;
    const itemsList = document.getElementById('cartItems');
    itemsList.innerHTML = '';
    let total = 0;

    cart.forEach((item, index) => {
        total += parseFloat(item.price);
        const div = document.createElement('div');
        div.style.display = 'flex';
        div.style.justifyContent = 'space-between';
        div.style.marginBottom = '1rem';
        div.innerHTML = `
            <span>${item.name}</span>
            <span>${item.price} ر.ع <i class="fas fa-trash" style="color:red; margin-right:10px; cursor:pointer;" onclick="removeFromCart(${index})"></i></span>
        `;
        itemsList.appendChild(div);
    });
    document.getElementById('cartTotal').innerText = total.toFixed(3) + ' ر.ع';
}

window.removeFromCart = (index) => {
    cart.splice(index, 1);
    updateCartUI();
};

// 4. Order Logic
window.placeOrder = async () => {
    if (cart.length === 0) return alert('السلة فارغة!');
    
    const orderItems = cart.map(i => i.name).join(', ');
    const newOrder = {
        id: Date.now().toString(),
        customerName: currentUser.name,
        phone: currentUser.phone,
        address: currentUser.address,
        items: orderItems,
        status: 'pending',
        timestamp: new Date().getTime()
    };

    if (isDemoMode) {
        alert('تم إرسال طلبك (وضع التجربة)!');
        cart = [];
        updateCartUI();
        window.closeCart();
        // In demo mode, we can show a mock notification immediately
        setTimeout(() => {
            const notifBar = document.getElementById('notificationBar');
            const notifMsg = document.getElementById('notifMessage');
            notifMsg.innerText = `طلبك قيد التجهيز! الوقت المتوقع: 15 دقيقة`;
            notifBar.classList.add('show');
        }, 2000);
        return;
    }

    try {
        await addDoc(collection(db, "orders"), newOrder);
        alert('تم إرسال طلبك بنجاح! سيصلك تنبيه عند التجهيز.');
        cart = [];
        updateCartUI();
        window.closeCart();
    } catch (e) {
        alert('حدث خطأ أثناء إرسال الطلب');
    }
};

// 5. Real-time Notifications
function listenToMyOrders() {
    const q = query(
        collection(db, "orders"), 
        where("phone", "==", currentUser.phone)
    );

    onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
            const order = change.doc.data();
            const notifBar = document.getElementById('notificationBar');
            const notifMsg = document.getElementById('notifMessage');

            if (order.status === 'pending' && order.deliveryTime) {
                // Show notification about delivery time
                notifMsg.innerText = `طلبك قيد التجهيز! الوقت المتوقع: ${order.deliveryTime}`;
                notifBar.classList.add('show');
            } else if (order.status === 'delivered') {
                // Hide notification when delivered (as requested)
                // or show a brief success message
                notifMsg.innerText = `تم التوصيل بنجاح! شكراً لك.`;
                notifBar.style.background = '#4CAF50';
                notifBar.style.color = 'white';
                notifBar.classList.add('show');
                
                // Hide after 5 seconds
                setTimeout(() => {
                    notifBar.classList.remove('show');
                }, 5000);
            }
        });
        
        // Load activity for profile
        const activityList = document.getElementById('userActivity');
        activityList.innerHTML = '';
        snapshot.forEach(docSnap => {
             const o = docSnap.data();
             const div = document.createElement('div');
             div.style.padding = '10px';
             div.style.background = '#eee';
             div.style.borderRadius = '10px';
             div.style.marginBottom = '5px';
             div.innerHTML = `طلب: ${o.items} - <span style="color:${o.status === 'delivered' ? 'green' : 'orange'}">${o.status === 'delivered' ? 'تم التوصيل' : 'قيد الانتظار'}</span>`;
             activityList.appendChild(div);
        });
    });
}

window.loadUserProfile = () => {
    document.getElementById('userName').innerText = currentUser.name;
    document.getElementById('userPhone').innerText = currentUser.phone;
    document.getElementById('userAddress').innerText = currentUser.address;
};
