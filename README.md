# CostMap — U.S. Cost of Living Explorer

A front-end web application that visualizes cost-of-living metrics for U.S. cities using live public data from the Census Bureau and OpenStreetMap.

## Features

- **Searchable city table** — filter ~4,000+ cities by name or state, with sortable columns
- **Interactive map** — Leaflet.js map zooms to the selected city with a custom marker
- **Cost-of-living metrics** — median household income, home value, rent, monthly owner costs, rent burden, and price-to-income ratio, each compared to the national average
- **Composite cost index** — weighted score (100 = national average) with affordability tier labels
- **Side-by-side comparison** — click the "+" Compare button to split into two independent panes, each with its own map and metrics
- **Collapsible sidebar** — toggle the city list open/closed to maximize the viewing area
- **Responsive layout** — adapts to mobile with stacked panels

## Data Sources

All data is fetched live from public APIs at page load — no API keys required:

| Source | Data |
|--------|------|
| [U.S. Census Bureau ACS 5-Year](https://api.census.gov/) | Income, home values, rent, housing costs, population |
| [Nominatim / OpenStreetMap](https://nominatim.openstreetmap.org/) | City geocoding (coordinates) |
| [CARTO / OpenStreetMap](https://carto.com/) | Map tiles |

## Running

Serve the project directory with any static HTTP server:

```bash
cd cost-of-living
python3 -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080).

## Project Structure

```
index.html        Main page
css/styles.css    Styling
js/api.js         Census Bureau API client + Nominatim geocoder
js/map.js         Leaflet map factory (supports multiple instances)
js/app.js         Application logic — search, table, metrics, comparison mode
```
