// FRC Dashboard - Single Page Application Navigation

// SPA State Management
const APP_STATE = {
    currentView: 'dashboard',
    views: ['dashboard', 'tasks', 'attendance', 'weekly-tracking', 'team-management', 'purchasing']
};

// Page Titles Map
const PAGE_TITLES = {
    'dashboard': 'FRC Genel Görünüm Paneli',
    'tasks': 'Görevler',
    'attendance': 'Katılım',
    'weekly-tracking': 'Haftalık Takip',
    'team-management': 'Takım Yönetimi',
    'purchasing': 'Satın Alma'
};

// Initialize SPA on page load
document.addEventListener('DOMContentLoaded', function () {
    initializeSPA();
    setupNavigationListeners();
    handleInitialRoute();
});

// Initialize SPA environment
function initializeSPA() {
    // All view sections should have class 'view-section'
    const viewSections = document.querySelectorAll('.view-section');
    viewSections.forEach(section => {
        section.classList.add('hidden');
    });
}

// Set up click handlers for navigation links
function setupNavigationListeners() {
    const navLinks = document.querySelectorAll('aside nav a[data-view]');

    navLinks.forEach(link => {
        link.addEventListener('click', function (event) {
            event.preventDefault();
            const viewName = this.getAttribute('data-view');
            navigateToView(viewName);
        });
    });
}

// Navigate to a specific view
function navigateToView(viewName) {
    if (!APP_STATE.views.includes(viewName)) {
        console.error(`View "${viewName}" not found`);
        return;
    }

    // Hide all views
    document.querySelectorAll('.view-section').forEach(section => {
        section.classList.add('hidden');
    });

    // Show selected view
    const targetView = document.getElementById(`${viewName}-view`);
    if (targetView) {
        targetView.classList.remove('hidden');
    }

    // Update header title
    updateHeaderTitle(viewName);

    // Update sidebar active state
    updateSidebarActiveState(viewName);

    // Update browser history
    const url = viewName === 'dashboard' ? '/' : `#${viewName}`;
    history.pushState({ view: viewName }, '', url);

    // Update app state
    APP_STATE.currentView = viewName;
}

// Update header title
function updateHeaderTitle(viewName) {
    const headerTitle = document.querySelector('header h2');
    if (headerTitle) {
        headerTitle.textContent = PAGE_TITLES[viewName] || 'FRC Paneli';
    }
}

// Update sidebar active state
function updateSidebarActiveState(viewName) {
    const navLinks = document.querySelectorAll('aside nav a[data-view]');

    navLinks.forEach(link => {
        const linkView = link.getAttribute('data-view');

        // Remove active classes
        link.classList.remove('sidebar-active', 'text-primary');
        link.classList.add('text-slate-400');

        // Add active classes to current view
        if (linkView === viewName) {
            link.classList.add('sidebar-active', 'text-primary');
            link.classList.remove('text-slate-400');
        }
    });
}

// Handle initial route (on page load or refresh)
function handleInitialRoute() {
    const hash = window.location.hash.substring(1); // Remove #
    const initialView = hash && APP_STATE.views.includes(hash) ? hash : 'dashboard';
    navigateToView(initialView);
}

// Handle browser back/forward buttons
window.addEventListener('popstate', function (event) {
    if (event.state && event.state.view) {
        navigateToView(event.state.view);
    } else {
        navigateToView('dashboard');
    }
});

// Modal utilities
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}

// Close modal when clicking outside
document.addEventListener('click', function (event) {
    if (event.target.classList.contains('modal-backdrop')) {
        closeModal(event.target.id);
    }
});

// Utility functions
function formatDate(date) {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(date).toLocaleDateString('tr-TR', options);
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('tr-TR', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);
}

function calculatePercentage(value, total) {
    return total > 0 ? Math.round((value / total) * 100) : 0;
}
