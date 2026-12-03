import os
import re
import sys
import subprocess
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed

BASE_URL = "https://cinecat.eu"
RESOLVE_IP = "104.21.23.9"

downloaded = set()
visited_urls = set()

def fetch_file(rel_path):
    url = urllib.parse.urljoin(BASE_URL, rel_path)
    clean = rel_path.split('?')[0].lstrip('/')
    if not clean:
        clean = "index.html"
    dest_path = os.path.join(os.getcwd(), clean.replace('/', os.sep))

    if os.path.exists(dest_path) and os.path.getsize(dest_path) > 0:
        with open(dest_path, "rb") as f:
            return rel_path, dest_path, f.read(), True

    cmd = [
        "curl.exe", "-s", "-k",
        "--resolve", f"cinecat.eu:443:{RESOLVE_IP}",
        "-A", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        url
    ]
    res = subprocess.run(cmd, capture_output=True)
    if res.returncode == 0 and len(res.stdout) > 0:
        os.makedirs(os.path.dirname(dest_path), exist_ok=True)
        with open(dest_path, "wb") as f:
            f.write(res.stdout)
        return rel_path, dest_path, res.stdout, False

    # Try fallback IP
    cmd2 = [
        "curl.exe", "-s", "-k",
        "--resolve", f"cinecat.eu:443:172.64.80.1",
        "-A", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        url
    ]
    res2 = subprocess.run(cmd2, capture_output=True)
    if res2.returncode == 0 and len(res2.stdout) > 0:
        os.makedirs(os.path.dirname(dest_path), exist_ok=True)
        with open(dest_path, "wb") as f:
            f.write(res2.stdout)
        return rel_path, dest_path, res2.stdout, False

    return rel_path, dest_path, None, False

def extract_links(content, context_url):
    try:
        text = content.decode("utf-8", errors="ignore")
    except Exception:
        return set()

    links = set()
    for m in re.findall(r'["\'](/_app/[^"\'\s)]+)["\']', text):
        links.add(m)
    for m in re.findall(r'["\'](/splash_screens/[^"\'\s)]+)["\']', text):
        links.add(m)
    for m in re.findall(r'["\'](\.\./[^"\'\s)]+)["\']', text):
        resolved = urllib.parse.urljoin(context_url, m)
        path = urllib.parse.urlparse(resolved).path
        links.add(path)
    for m in re.findall(r'["\'](\./[^"\'\s)]+)["\']', text):
        resolved = urllib.parse.urljoin(context_url, m)
        path = urllib.parse.urlparse(resolved).path
        links.add(path)

    return links

def sync():
    print("Starting fast mirror of cinecat.eu...")
    initial = [
        "/",
        "/config.js",
        "/manifest.json",
        "/favicon.ico",
        "/favicon-32x32.png",
        "/favicon-16x16.png",
        "/apple-touch-icon.png",
        "/safari-pinned-tab.svg",
        "/android-chrome-192x192.png",
        "/android-chrome-512x512.png",
        "/embed-preview.png",
        "/robots.txt",
        "/sitemap.xml",
        "/_app/version.json",
        "/_app/immutable/entry/start.CT_iceTy.js",
        "/_app/immutable/entry/app.Qg54Pw7m.js"
    ]

    if os.path.exists('_app/immutable/entry/app.Qg54Pw7m.js'):
        with open('_app/immutable/entry/app.Qg54Pw7m.js', 'r', encoding='utf-8', errors='ignore') as f:
            app_text = f.read()
            for rel in re.findall(r'["\'](\.\./[^"\'\s)]+)["\']', app_text):
                resolved = urllib.parse.urljoin('/_app/immutable/entry/app.js', rel)
                initial.append(urllib.parse.urlparse(resolved).path)
            for rel in re.findall(r'nodes/([A-Za-z0-9_\-\.]+)', app_text):
                initial.append(f'/_app/immutable/nodes/{rel}')
            for rel in re.findall(r'chunks/([A-Za-z0-9_\-\.]+)', app_text):
                initial.append(f'/_app/immutable/chunks/{rel}')

    if os.path.exists('index.html'):
        with open('index.html', 'r', encoding='utf-8', errors='ignore') as f:
            idx_text = f.read()
            for m in re.findall(r'(?:href|src)=["\']([^"\'\s)]+)["\']', idx_text):
                if m.startswith('/'):
                    initial.append(m)

    queue = set(initial)
    total_downloaded = 0

    while queue:
        batch = [p for p in queue if p not in visited_urls]
        for p in batch:
            visited_urls.add(p)
        queue = set()

        if not batch:
            break

        print(f"\nProcessing batch of {len(batch)} items with 8 workers...")
        with ThreadPoolExecutor(max_workers=8) as executor:
            futures = {executor.submit(fetch_file, path): path for path in batch}
            for future in as_completed(futures):
                path = futures[future]
                try:
                    rel_path, dest_path, content, cached = future.result()
                    if content:
                        total_downloaded += 1
                        status = "CACHED" if cached else "FETCHED"
                        print(f"[{status}] {rel_path} ({len(content)} bytes)")
                        if rel_path.endswith('.js') or rel_path.endswith('.css') or rel_path.endswith('.json') or rel_path.endswith('.html') or 'manifest' in rel_path:
                            new_links = extract_links(content, urllib.parse.urljoin(BASE_URL, rel_path))
                            for nl in new_links:
                                if nl not in visited_urls:
                                    queue.add(nl)
                    else:
                        print(f"[FAIL] {rel_path}")
                except Exception as e:
                    print(f"[ERR] {path}: {e}")

    print(f"\nAll assets synced! Total items processed: {len(visited_urls)}")

def cleanup_404s():
    deleted = 0
    for root, dirs, files in os.walk('.'):
        for f in files:
            if f in ('index.html', 'login.html'):
                continue
            filepath = os.path.join(root, f)
            try:
                with open(filepath, 'rb') as fp:
                    head = fp.read(50)
                    if b'<!doctype html>' in head.lower() or b'<html>' in head.lower():
                        if not f.endswith('.html'):
                            fp.close()
                            os.remove(filepath)
                            deleted += 1
                            print(f"Removed 404 fallback: {filepath}")
            except Exception:
                pass
    print(f"Cleanup finished. Removed {deleted} 404 fallback files.")

def scan_css():
    urls = set()
    for root, dirs, files in os.walk('.'):
        for f in files:
            if f.endswith('.css'):
                with open(os.path.join(root, f), 'r', encoding='utf-8', errors='ignore') as fp:
                    css = fp.read()
                    for u in re.findall(r'url\([\'"]?([^\'"\)]+)[\'"]?\)', css):
                        if not u.startswith('data:') and not u.startswith('http'):
                            urls.add(u)
    print(f"Unique URLs in CSS files: {len(urls)}")
    for u in sorted(urls):
        res = fetch_file(u)
        print(f"  {u} -> {len(res[2]) if res[2] else 'FAILED'}")

def inspect_app():
    target = '_app/immutable/entry/app.Qg54Pw7m.js'
    if os.path.exists(target):
        with open(target, 'r', encoding='utf-8', errors='ignore') as f:
            text = f.read()
        matches = set(re.findall(r'["\']([^"\']+\.js[^"\']*)["\']', text))
        print("Total .js references in app.js:", len(matches))
        for m in sorted(matches):
            print(" ", m)

def main():
    cmd = (sys.argv[1] if len(sys.argv) > 1 else 'sync').lower()
    if cmd == 'cleanup':
        cleanup_404s()
    elif cmd == 'scan':
        scan_css()
    elif cmd == 'inspect':
        inspect_app()
    else:
        sync()

if __name__ == "__main__":
    main()
