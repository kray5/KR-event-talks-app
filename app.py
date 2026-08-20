import os
import sys

# Ensure Anaconda / Windows SSL DLLs are loaded properly
conda_lib_bin = r'C:\Users\rayko\anaconda3\Library\bin'
if os.path.isdir(conda_lib_bin):
    os.environ['PATH'] = conda_lib_bin + ';' + os.environ.get('PATH', '')
    if hasattr(os, 'add_dll_directory'):
        try:
            os.add_dll_directory(conda_lib_bin)
        except Exception:
            pass

import re
import html
import time
import logging
from datetime import datetime, timezone
import requests
import xml.etree.ElementTree as ET
from flask import Flask, render_template, jsonify, request

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s'
)
logger = logging.getLogger(__name__)

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION_SECONDS = 300  # 5 minutes cache

# In-memory cache store
_feed_cache = {
    "data": None,
    "last_fetched_time": 0,
    "last_fetched_iso": None
}

def clean_html_text(raw_html):
    """Strip HTML tags and normalize whitespace for clean plain text."""
    if not raw_html:
        return ""
    text = re.sub(r'<[^>]+>', ' ', raw_html)
    text = html.unescape(text)
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_release_feed(xml_content):
    """Parse Atom XML feed into structured Python dictionary."""
    root = ET.fromstring(xml_content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}

    feed_title_el = root.find('atom:title', ns)
    feed_title = feed_title_el.text.strip() if feed_title_el is not None and feed_title_el.text else "BigQuery - Release notes"
    
    feed_updated_el = root.find('atom:updated', ns)
    feed_updated = feed_updated_el.text.strip() if feed_updated_el is not None and feed_updated_el.text else ""

    categories_set = set()
    entries = []

    for entry_el in root.findall('atom:entry', ns):
        title_el = entry_el.find('atom:title', ns)
        title = title_el.text.strip() if title_el is not None and title_el.text else "Update"

        id_el = entry_el.find('atom:id', ns)
        entry_id = id_el.text.strip() if id_el is not None and id_el.text else ""

        updated_el = entry_el.find('atom:updated', ns)
        updated = updated_el.text.strip() if updated_el is not None and updated_el.text else ""

        link_el = entry_el.find('atom:link', ns)
        link = link_el.attrib.get('href', '').strip() if link_el is not None else ""
        if not link and entry_id.startswith("http"):
            link = entry_id

        content_el = entry_el.find('atom:content', ns)
        raw_content = content_el.text.strip() if content_el is not None and content_el.text else ""

        # Split content into structured sections based on <h3> tags
        raw_parts = re.split(r'(<h3>.*?</h3>)', raw_content)
        sections = []
        current_category = "General"

        for part in raw_parts:
            part = part.strip()
            if not part:
                continue
            if part.startswith('<h3>') and part.endswith('</h3>'):
                current_category = re.sub(r'<[^>]+>', '', part).strip() or "General"
                categories_set.add(current_category)
            else:
                plain_snippet = clean_html_text(part)
                # Check for launch stage tags
                stage = None
                if re.search(r'\b(generally available|GA)\b', plain_snippet, re.IGNORECASE):
                    stage = "GA"
                elif re.search(r'\b(preview)\b', plain_snippet, re.IGNORECASE):
                    stage = "Preview"
                elif re.search(r'\b(deprecated|deprecation)\b', plain_snippet, re.IGNORECASE):
                    stage = "Deprecated"

                sections.append({
                    "category": current_category,
                    "stage": stage,
                    "html": part,
                    "plain_text": plain_snippet
                })

        # If no <h3> was present in content
        if not sections and raw_content:
            plain_snippet = clean_html_text(raw_content)
            sections.append({
                "category": "General",
                "stage": None,
                "html": raw_content,
                "plain_text": plain_snippet
            })
            categories_set.add("General")

        # Compile overall summary from first section or content
        overall_plain = clean_html_text(raw_content)
        primary_category = sections[0]["category"] if sections else "Update"

        entries.append({
            "id": entry_id,
            "title": title,
            "updated": updated,
            "link": link,
            "primary_category": primary_category,
            "raw_html": raw_content,
            "plain_text": overall_plain,
            "sections": sections
        })

    # Sort categories alphabetically with Feature/Announcement first
    priority_order = ["Feature", "Announcement", "Changed", "Deprecated", "Fix", "Security", "General"]
    sorted_categories = sorted(
        list(categories_set),
        key=lambda c: (priority_order.index(c) if c in priority_order else 99, c)
    )

    return {
        "title": feed_title,
        "feed_updated": feed_updated,
        "feed_url": FEED_URL,
        "total_entries": len(entries),
        "categories": sorted_categories,
        "entries": entries
    }

def fetch_feed_data(force_refresh=False):
    """Fetch and parse feed with caching."""
    now = time.time()
    if not force_refresh and _feed_cache["data"] and (now - _feed_cache["last_fetched_time"] < CACHE_DURATION_SECONDS):
        logger.info("Serving BigQuery release notes from in-memory cache.")
        return _feed_cache["data"], False

    logger.info("Fetching fresh BigQuery release notes from %s ...", FEED_URL)
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/atom+xml,application/xml,text/xml;q=0.9,*/*;q=0.8'
    }

    try:
        response = requests.get(FEED_URL, headers=headers, timeout=12)
        response.raise_for_status()
        parsed_data = parse_release_feed(response.content)

        # Update cache
        _feed_cache["data"] = parsed_data
        _feed_cache["last_fetched_time"] = now
        _feed_cache["last_fetched_iso"] = datetime.now(timezone.utc).isoformat()
        logger.info("Successfully fetched and parsed %d release entries.", parsed_data["total_entries"])
        return parsed_data, True

    except Exception as e:
        logger.error("Error fetching release notes: %s", str(e), exc_info=True)
        # If cache exists, fall back to it
        if _feed_cache["data"]:
            logger.warning("Falling back to stale cached data.")
            return _feed_cache["data"], False
        raise

@app.route("/")
def index():
    """Render main application page."""
    return render_template("index.html")

@app.route("/api/release-notes")
def api_release_notes():
    """API endpoint to get parsed BigQuery release notes."""
    force_refresh = request.args.get("refresh", "false").lower() in ("true", "1", "yes")
    try:
        data, is_fresh = fetch_feed_data(force_refresh=force_refresh)
        return jsonify({
            "success": True,
            "fresh": is_fresh,
            "cached_at": _feed_cache["last_fetched_iso"],
            "data": data
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": f"Failed to retrieve release notes: {str(e)}"
        }), 500

@app.route("/api/health")
def api_health():
    """Health check endpoint."""
    return jsonify({
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "cache_available": _feed_cache["data"] is not None
    })

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print(f"🚀 Starting BigQuery Release Notes Web App on http://127.0.0.1:{port}")
    app.run(host="0.0.0.0", port=port, debug=True)
