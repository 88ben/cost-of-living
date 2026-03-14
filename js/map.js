function createCityMap(containerId) {
    const DEFAULT_CENTER = [39.8283, -98.5795];
    const DEFAULT_ZOOM = 4;
    const CITY_ZOOM = 12;

    const markerIcon = L.divIcon({
        className: 'map-marker',
        html: '<svg width="30" height="40" viewBox="0 0 30 40">'
            + '<path d="M15 0C6.716 0 0 6.716 0 15c0 11.25 15 25 15 25s15-13.75 15-25C30 6.716 23.284 0 15 0z" fill="#1B2A4A"/>'
            + '<circle cx="15" cy="14" r="6.5" fill="#D4A853"/></svg>',
        iconSize: [30, 40],
        iconAnchor: [15, 40],
        popupAnchor: [0, -40]
    });

    const container = document.getElementById(containerId);
    const wrapper = container.parentElement;

    const map = L.map(containerId, {
        center: DEFAULT_CENTER,
        zoom: DEFAULT_ZOOM,
        zoomControl: true,
        scrollWheelZoom: true
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 19
    }).addTo(map);

    let marker = null;
    let noticeEl = null;

    return {
        focusCity(lat, lng, popupHtml) {
            this.clearNotice();
            if (marker) map.removeLayer(marker);
            marker = L.marker([lat, lng], { icon: markerIcon })
                .addTo(map)
                .bindPopup(popupHtml, { className: 'map-popup', closeButton: false, offset: [0, -4] })
                .openPopup();
            map.flyTo([lat, lng], CITY_ZOOM, { duration: 1.5, easeLinearity: 0.25 });
        },
        clearMarker() {
            if (marker) { map.removeLayer(marker); marker = null; }
        },
        reset() {
            this.clearMarker();
            this.clearNotice();
            map.flyTo(DEFAULT_CENTER, DEFAULT_ZOOM, { duration: 1 });
        },
        showNotice(text) {
            this.clearNotice();
            noticeEl = document.createElement('div');
            noticeEl.className = 'map-notice';
            noticeEl.innerHTML =
                '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">'
                + '<circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/></svg>'
                + '<span>' + text + '</span>';
            wrapper.appendChild(noticeEl);
        },
        clearNotice() {
            if (noticeEl && noticeEl.parentElement) { noticeEl.remove(); noticeEl = null; }
        },
        invalidateSize() { map.invalidateSize(); },
        destroy() { map.remove(); }
    };
}
