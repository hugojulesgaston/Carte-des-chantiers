// 1. Initialisation de la carte
const map = L.map('map', {
    center: [46.603354, 1.888334],
    zoom: 6,
    minZoom: 5,
    maxZoom: 14,
    zoomControl: true
});

// 2. Contour de la France
fetch('metropole.geojson')
    .then(response => response.json())
    .then(geojsonData => {
        const franceLayer = L.geoJSON(geojsonData, {
            style: {
                fillColor: '#ffffff',
                weight: 2,
                opacity: 1,
                color: '#2c3e50',
                fillOpacity: 1
            }
        }).addTo(map);
        map.fitBounds(franceLayer.getBounds());
    });

// 3. Formes SVG
function createShapeIcon(forme, couleur) {
    let svgShape = '';
    const size = 22;
    const shapeName = forme ? forme.trim().toLowerCase() : 'cercle';
    const fillColor = couleur ? couleur.trim() : '#3498db';

    switch (shapeName) {
        case 'carre':
            svgShape = `<rect x="3" y="3" width="16" height="16" fill="${fillColor}" stroke="#fff" stroke-width="2"/>`;
            break;
        case 'triangle':
            svgShape = `<polygon points="11,2 20,19 2,19" fill="${fillColor}" stroke="#fff" stroke-width="2"/>`;
            break;
        case 'losange':
            svgShape = `<polygon points="11,1 21,11 11,21 1,11" fill="${fillColor}" stroke="#fff" stroke-width="2"/>`;
            break;
        case 'hexagone':
            svgShape = `<polygon points="11,1 20,6 20,16 11,21 2,16 2,6" fill="${fillColor}" stroke="#fff" stroke-width="2"/>`;
            break;
        case 'etoile':
            svgShape = `<polygon points="11,1 14,8 21,8 15,13 17,20 11,16 5,20 7,13 1,8 8,8" fill="${fillColor}" stroke="#fff" stroke-width="1.5"/>`;
            break;
        case 'croix':
            svgShape = `<polygon points="8,2 14,2 14,8 20,8 20,14 14,14 14,20 8,20 8,14 2,14 2,8 8,8" fill="${fillColor}" stroke="#fff" stroke-width="1.5"/>`;
            break;
        case 'pin':
            svgShape = `<path d="M11 1C6.5 1 3 4.5 3 9c0 5.5 8 12 8 12s8-6.5 8-12c0-4.5-3.5-8-8-8z" fill="${fillColor}" stroke="#fff" stroke-width="1.5"/>`;
            break;
        case 'cercle':
        default:
            svgShape = `<circle cx="11" cy="11" r="8" fill="${fillColor}" stroke="#fff" stroke-width="2"/>`;
            break;
    }

    return L.divIcon({
        className: 'custom-shape',
        html: `<svg width="${size}" height="${size}" viewBox="0 0 22 22">${svgShape}</svg>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
    });
}

// 4. Lecture du CSV
Papa.parse('points.csv', {
    download: true,
    header: true,
    skipEmptyLines: true,
    complete: function(results) {
        results.data.forEach(point => {
            const lat = parseFloat(point.lat);
            const lon = parseFloat(point.lon);
            
            if (!isNaN(lat) && !isNaN(lon)) {
                const marker = L.marker([lat, lon], {
                    icon: createShapeIcon(point.forme, point.couleur)
                }).addTo(map);

                if (point.infobulle) {
                    marker.bindTooltip(point.infobulle, {
                        direction: 'top',
                        offset: [0, -10]
                    });
                }

                marker.on('click', () => {
                    openCarouselModal(point.infobulle, point.id, point.pref);
                });
            }
        });
    }
});

// 5. Gestion de la modale, des titres, du texte et du Carrousel
const modal = document.getElementById('modal');
const modalTitle = document.getElementById('modal-title');
const modalDesc = document.getElementById('modal-desc');
const carouselImg = document.getElementById('carousel-img');
const carouselCounter = document.getElementById('carousel-counter');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const defaultPageTitle = document.title;

let currentImages = [];
let currentIndex = 0;
let preferredIndex = 0;

function openCarouselModal(infobulle, id, pref) {
    const titre = (infobulle && infobulle.trim() !== '') ? infobulle.trim() : 'Galerie photos';
    modalTitle.textContent = titre;
    document.title = titre;
    
    currentImages = [];
    currentIndex = 0;

    const prefNum = parseInt(pref, 10);
    preferredIndex = (!isNaN(prefNum) && prefNum > 0) ? prefNum - 1 : 0;
    
    carouselImg.src = '';
    carouselImg.alt = 'Chargement des photos...';
    carouselCounter.textContent = 'Recherche...';
    prevBtn.style.display = 'none';
    nextBtn.style.display = 'none';
    modalDesc.textContent = 'Chargement de la description...';
    modal.style.display = 'flex';

    if (!id || id.trim() === '') {
        modalDesc.textContent = 'Aucune description disponible.';
        updateCarousel();
        return;
    }

    const cleanId = id.trim();

    // Chargement du texte depuis texte/ID.txt
    fetch(`texte/${cleanId}.txt`)
        .then(response => {
            if (!response.ok) throw new Error('Fichier texte absent');
            return response.text();
        })
        .then(textData => {
            modalDesc.textContent = textData;
        })
        .catch(() => {
            modalDesc.textContent = 'Aucune description disponible pour ce point.';
        });

    // Chargement séquentiel des photos depuis images/ID/
    const folderPath = `images/${cleanId}`;
    loadSequentialImages(folderPath, 1);
}

function loadSequentialImages(folderPath, index) {
    const imgUrl = `${folderPath}/${index}.jpg`;
    const tester = new Image();

    tester.onload = function() {
        currentImages.push(imgUrl);

        if (currentImages.length - 1 === preferredIndex) {
            currentIndex = preferredIndex;
            updateCarousel();
        } else if (currentImages.length === 1) {
            currentIndex = 0;
            updateCarousel();
        } else {
            carouselCounter.textContent = `${currentIndex + 1} / ${currentImages.length}`;
            prevBtn.style.display = 'block';
            nextBtn.style.display = 'block';
        }

        loadSequentialImages(folderPath, index + 1);
    };

    tester.onerror = function() {
        if (currentImages.length > 0 && preferredIndex >= currentImages.length) {
            currentIndex = 0;
            updateCarousel();
        } else if (currentImages.length === 0) {
            updateCarousel();
        }
    };

    tester.src = imgUrl;
}

function updateCarousel() {
     resetZoom(); // Remet l'image à taille normale lors d'un changement de diapo
    // ... reste de la fonction inchangé
    if (currentImages.length === 0) {
        carouselImg.src = '';
        carouselImg.alt = 'Aucune image trouvée dans ce dossier';
        carouselCounter.textContent = '0 / 0';
        prevBtn.style.display = 'none';
        nextBtn.style.display = 'none';
        return;
    }

    carouselImg.src = currentImages[currentIndex];
    carouselCounter.textContent = `${currentIndex + 1} / ${currentImages.length}`;

    const showArrows = currentImages.length > 1 ? 'block' : 'none';
    prevBtn.style.display = showArrows;
    nextBtn.style.display = showArrows;
}

function changeSlide(direction) {
    if (currentImages.length <= 1) return;
    currentIndex = (currentIndex + direction + currentImages.length) % currentImages.length;
    updateCarousel();
}

function closeModal() {
     resetZoom(); // Remet l'image à taille normale lors d'un changement de diapo
    // ... reste de la fonction inchangé
    modal.style.display = 'none';
    carouselImg.src = '';
    document.title = defaultPageTitle;
}

modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
});

document.addEventListener('keydown', (e) => {
    if (modal.style.display === 'flex') {
        if (e.key === 'ArrowLeft') changeSlide(-1);
        if (e.key === 'ArrowRight') changeSlide(1);
        if (e.key === 'Escape') closeModal();
    }
});

// --- 6. ZOOM PROGRESSIF À LA MOLETTE + BADGE DE FACTEUR DE ZOOM ---
const zoomBadge = document.getElementById('zoom-badge');

let currentZoom = 1;
const minZoom = 1;
const maxZoom = 6;      // Facteur de zoom maximum (ex: 5x)
const zoomStep = 0.25;  // Pas de zoom à chaque cran de molette
const clickZoom = 2.5;  // Facteur de zoom au clic rapide

function resetZoom() {
    currentZoom = 1;
    carouselImg.classList.remove('zoomed');
    carouselImg.style.transform = 'scale(1)';
    carouselImg.style.transformOrigin = 'center center';
    if (zoomBadge) zoomBadge.style.display = 'none';
}

function updateZoomView(e) {
    if (currentZoom > 1) {
        carouselImg.classList.add('zoomed');
        const rect = carouselImg.getBoundingClientRect();
        const xPercent = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
        const yPercent = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
        
        carouselImg.style.transformOrigin = `${xPercent}% ${yPercent}%`;
        carouselImg.style.transform = `scale(${currentZoom})`;
        
        // Affiche le facteur de zoom en temps réel
        if (zoomBadge) {
            zoomBadge.textContent = `Zoom : ${currentZoom.toFixed(2)}x`;
            zoomBadge.style.display = 'block';
        }
    } else {
        resetZoom();
    }
}

// Molette de la souris
document.querySelector('.carousel-container').addEventListener('wheel', function (e) {
    if (currentImages.length === 0) return;
    e.preventDefault();

    if (e.deltaY < 0) {
        currentZoom = Math.min(maxZoom, currentZoom + zoomStep);
    } else {
        currentZoom = Math.max(minZoom, currentZoom - zoomStep);
    }
    updateZoomView(e);
}, { passive: false });

// Clic simple sur l'image
carouselImg.addEventListener('click', function (e) {
    if (currentImages.length === 0) return;
    currentZoom = (currentZoom > 1) ? 1 : clickZoom;
    updateZoomView(e);
});

// Déplacement de la vue à la souris
carouselImg.addEventListener('mousemove', function (e) {
    if (currentZoom <= 1) return;
    const rect = carouselImg.getBoundingClientRect();
    const xPercent = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPercent = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    carouselImg.style.transformOrigin = `${xPercent}% ${yPercent}%`;
});

// --- 7. GESTION TACTILE SUR SMARTPHONE (PINCEMENT 2 DOIGTS + GLISSEMENT 1 DOIGT) ---
let initialPinchDistance = null;
let initialZoomOnPinch = 1;

// Calcule la distance entre deux doigts sur l'écran
function getPinchDistance(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
}

// Calcule le point central entre les deux doigts
function getPinchCenter(touches) {
    return {
        clientX: (touches[0].clientX + touches[1].clientX) / 2,
        clientY: (touches[0].clientY + touches[1].clientY) / 2
    };
}

carouselContainer.addEventListener('touchstart', function (e) {
    if (currentImages.length === 0) return;

    if (e.touches.length === 2) {
        // Début du pincement à 2 doigts
        initialPinchDistance = getPinchDistance(e.touches);
        initialZoomOnPinch = currentZoom;
    }
}, { passive: false });

carouselContainer.addEventListener('touchmove', function (e) {
    if (currentImages.length === 0) return;

    if (e.touches.length === 2 && initialPinchDistance !== null) {
        // Pincement à 2 doigts pour zoomer / dézoomer
        e.preventDefault();
        const currentDistance = getPinchDistance(e.touches);
        const scaleRatio = currentDistance / initialPinchDistance;
        
        currentZoom = Math.max(minZoom, Math.min(maxZoom, initialZoomOnPinch * scaleRatio));
        const centerPoint = getPinchCenter(e.touches);
        updateZoomView(centerPoint);

    } else if (e.touches.length === 1 && currentZoom > 1) {
        // Glissement à 1 doigt pour explorer l'image quand elle est déjà zoomée
        e.preventDefault();
        const touch = e.touches[0];
        const rect = carouselImg.getBoundingClientRect();
        const xPercent = Math.max(0, Math.min(100, ((touch.clientX - rect.left) / rect.width) * 100));
        const yPercent = Math.max(0, Math.min(100, ((touch.clientY - rect.top) / rect.height) * 100));
        carouselImg.style.transformOrigin = `${xPercent}% ${yPercent}%`;
    }
}, { passive: false });

carouselContainer.addEventListener('touchend', function (e) {
    if (e.touches.length < 2) {
        initialPinchDistance = null;
    }
});

