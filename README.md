# 🌤️ WeatherNow: City Weather Dashboard

A responsive, atmospheric glassmorphism weather dashboard powered by the **Open-Meteo REST API**, built with semantic HTML5, modern CSS3, and vanilla JavaScript.

🔗 **Live Demo:** [https://shareefshaik1234.github.io/weathernow-dashboard/](https://shareefshaik1234.github.io/weathernow-dashboard/)

![WeatherNow Dashboard Preview](./preview.png)

---

## ✨ Features

* **Real-Time Weather & 7-Day Forecast:** Searches any city worldwide by chaining the Open-Meteo Geocoding API and Forecast API to display current temperature, weather conditions, wind speed, humidity, and a 7-day high/low outlook.
* **Today's Hourly Temperature Chart:** Visualizes the next 24 hours of temperature trends using an interactive, dynamically scaled CSS bar chart.
* **Saved Favourite Cities (`localStorage`):** Save, load in one click, and remove favourite cities with duplicate detection and persistent browser storage across refreshes.
* **Session Memory & `°C` / `°F` Unit Toggle:** Converts all temperatures between Celsius and Fahrenheit without floating-point drift, and automatically restores your last searched city and preferred temperature unit on page load.
* **Geolocation & Dynamic Atmospheric Themes:** Detects current device coordinates via the browser Geolocation API and shifts background sky gradients dynamically based on live weather codes (sunny, cloudy, rain, snow).
* **Accessible & Mobile-First Design:** Responsive layout down to `375px` screens, keyboard-accessible controls with visible focus states, and ARIA live status/error banners.

---

## 🛠️ Tech Stack

* **Frontend:** HTML5, CSS3 (Custom Properties, Flexbox, Glassmorphism, Keyframe Animations), Vanilla JavaScript (ES6+, `async/await`, Fetch API, `localStorage`, Geolocation API)
* **APIs:** [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api) & [Open-Meteo Weather Forecast API](https://open-meteo.com/en/docs) (No API key required)
* **Deployment:** GitHub Pages

---

## 📁 Project Structure

```text
weathernow-dashboard/
├── index.html      # Semantic markup, search form, saved chips bar, and weather sections
├── style.css       # Atmospheric glassmorphism styling, sky themes, hourly chart, and 375px media queries
├── script.js       # Open-Meteo API integration, unit conversion, DOM rendering, and localStorage state
├── preview.png     # Dashboard screenshot
└── README.md       # Project documentation
