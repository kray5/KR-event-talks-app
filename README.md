# 📊 BigQuery Release Notes Web App & 𝕏 Broadcaster

A modern, fast, and responsive web application built with **Python Flask** and vanilla **HTML5 / CSS3 / JavaScript** to track Google Cloud BigQuery release updates live from the official Atom feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`) and broadcast updates to 𝕏 (Twitter) with one click.

---

## ✨ Features

- 🔄 **Live Feed Synchronization & Refresh Spinner**:
  - Automatically fetches and parses official BigQuery release notes.
  - Interactive **Refresh button with animated spinner** for on-demand sync.
  - Smart server-side in-memory caching to optimize network performance.
- 🐦 **𝕏 (Twitter) Integration**:
  - **Card-Level Tweet**: 1-click button on each update card to compose a tweet with the date, title, link, and hashtags.
  - **Highlight & Tweet (Text Selection Tool)**: Select/highlight *any* sentence or snippet in the release notes to reveal a floating **"Tweet Selection"** button.
  - **Custom Tweet Composer Modal**: Real-time 280-character count indicator, hashtag toggles (`#BigQuery`, `#GoogleCloud`, `#GCP`, `#DataEngineering`, etc.), "Copy Text" button, and direct Twitter Web Intent publisher.
- 🔍 **Live Search & Filter**:
  - Instant client-side search across release titles, text snippets, and categories.
  - Filter chips for `Feature`, `Announcement`, `GA (General Availability)`, `Preview`, and `Deprecated`.
  - Sort by newest or oldest release dates.
  - Quick keyboard shortcuts: `Ctrl+K` or `/` to search, `R` to refresh, `Esc` to close modal.
- 🎨 **Google Cloud Design System**:
  - Clean Material / Cloud Console aesthetic with responsive grid layout.
  - Built-in **Dark / Light mode** toggle with persistent local storage.
  - Expand / Collapse all release entries.

---

## 🚀 Getting Started

### 1. Launch the Application

Double-click `run.bat` or run in your terminal:

```powershell
python app.py
```

### 2. Open the Web Browser

Navigate to:
```
http://127.0.0.1:5000
```

---

## 📁 Project Structure

```
agy-cli-projects/
├── app.py                  # Python Flask backend & Atom XML feed parser
├── requirements.txt        # Dependencies (Flask, requests)
├── run.bat                 # Windows launch helper script
├── templates/
│   └── index.html          # Semantic HTML5 frontend layout
└── static/
    ├── css/
    │   └── style.css       # Responsive styling & light/dark theme
    └── js/
        └── app.js          # Feed fetching, refresh spinner, tweet tools
```
