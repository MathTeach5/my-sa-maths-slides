#!/usr/bin/env python3
"""
build_tree.py — generates vanilla/tree.json from the vault repository.

Walks the vault (the cloned GitHub repo `MathTeach5/my-sa-maths-slides`,
by default the sibling folder ../../vault relative to this script) and
emits a tree manifest with the SAME shape as src/lib/vault/reader.ts
`buildVaultTree`:

    {
      "root": {
        "kind": "group", "name": "الخزنة", "path": "",
        "stats": {"collections": n, "chapters": n, "items": n, "slides": n},
        "children": [ GroupNode | CollectionNode, ... ]
      }
    }

Rules (mirror reader.ts):
  - A directory containing index.json is a *collection*; its chapters/items
    come from index.json (never guessed from file names).
  - Directories above collections are plain groups.
  - Per-item `slidesCount` counts the files listed in the item's index.json
    `slides` array that actually exist on disk (playable slides).
  - `hasPdf` is true when the item's `source` PDF exists on disk.
  - .git / node_modules / .next directories are ignored; *.pdf files never
    count as "direct files" when deciding whether to keep an empty group
    (empty subjects still render as "قريباً" instead of disappearing).

Re-run this ONLY when folders are added/renamed (subjects, semesters,
levels, grades, new lesson folders). Adding a slide to an EXISTING lesson
needs NO rebuild — the site fetches the lesson's index.json fresh at
runtime.
"""

import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_VAULT = os.path.normpath(os.path.join(HERE, "..", "..", "vault"))
DEFAULT_OUT = os.path.join(HERE, "..", "tree.json")

IGNORED_DIRS = {".git", "node_modules", ".next"}


def empty_stats():
    return {"collections": 0, "chapters": 0, "items": 0, "slides": 0}


def add_stats(a, b):
    return {
        "collections": a["collections"] + b["collections"],
        "chapters": a["chapters"] + b["chapters"],
        "items": a["items"] + b["items"],
        "slides": a["slides"] + b["slides"],
    }


def read_collection_index(collection_abs):
    """Parse one index.json (returns None when unreadable/invalid)."""
    try:
        with open(os.path.join(collection_abs, "index.json"), encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data.get("chapters"), list):
            return None
        return data
    except (OSError, ValueError):
        return None


def slides_existing(collection_abs, item):
    """Count listed slides that actually exist on disk."""
    listed = item.get("slides") or []
    folder = item.get("folder")
    if not listed or not folder:
        return 0
    d = os.path.join(collection_abs, folder)
    existing = 0
    for file in listed:
        if os.path.isfile(os.path.join(d, file)):
            existing += 1
    return existing


def build_collection(name, rel_path, vault_root):
    """Build a collection node (chapters with item summaries + flags)."""
    collection_abs = os.path.join(vault_root, rel_path)
    index = read_collection_index(collection_abs)
    if index is None:
        return None

    stats = empty_stats()
    stats["collections"] = 1

    chapters = []
    for chapter in index["chapters"]:
        chapter_slides = 0
        items = []
        for item in chapter.get("items", []):
            existing = slides_existing(collection_abs, item)
            chapter_slides += existing
            stats["items"] += 1

            has_pdf = False
            source = item.get("source")
            if source:
                has_pdf = os.path.isfile(os.path.join(collection_abs, source))

            items.append(
                {
                    "id": item.get("id", ""),
                    "title": item.get("title", ""),
                    "type": item.get("type", ""),
                    "pages": item.get("pages"),
                    "hasPdf": has_pdf,
                    "slidesCount": existing,
                }
            )
        stats["chapters"] += 1
        stats["slides"] += chapter_slides
        chapters.append({"title": chapter.get("title", ""), "slidesCount": chapter_slides, "items": items})

    return {
        "kind": "collection",
        "name": name,
        "path": rel_path.replace(os.sep, "/"),
        "book": index.get("book"),
        "stats": stats,
        "chapters": chapters,
    }


def has_direct_files(abs_dir):
    """Any non-ignored, non-PDF file directly inside the folder?"""
    try:
        entries = os.listdir(abs_dir)
    except OSError:
        return False
    for e in entries:
        if e in IGNORED_DIRS:
            continue
        if e.endswith(".pdf"):
            continue
        if os.path.isfile(os.path.join(abs_dir, e)):
            return True
    return False


def walk(rel_path, node, vault_root):
    """Recursively build the vault tree under `node`."""
    abs_dir = os.path.join(vault_root, rel_path) if rel_path else vault_root
    try:
        entries = os.listdir(abs_dir)
    except OSError:
        return

    for entry in entries:
        if entry in IGNORED_DIRS:
            continue
        child_abs = os.path.join(abs_dir, entry)
        if not os.path.isdir(child_abs):
            continue
        child_rel = f"{rel_path}/{entry}" if rel_path else entry

        if os.path.isfile(os.path.join(child_abs, "index.json")):
            collection = build_collection(entry, child_rel, vault_root)
            if collection:
                node["children"].append(collection)
                node["stats"] = add_stats(node["stats"], collection["stats"])
        else:
            group = {
                "kind": "group",
                "name": entry,
                "path": child_rel,
                "stats": empty_stats(),
                "children": [],
            }
            walk(child_rel, group, vault_root)
            # Keep folders that own content (children or direct files like the
            # قدرات/تحصيلي `_.md` placeholders) so empty subjects still render
            # as "coming soon" instead of disappearing from the tree.
            if group["children"] or has_direct_files(child_abs):
                node["children"].append(group)
                node["stats"] = add_stats(node["stats"], group["stats"])


def build_vault_tree(vault_root):
    root = {
        "kind": "group",
        "name": "الخزنة",
        "path": "",
        "stats": empty_stats(),
        "children": [],
    }
    walk("", root, vault_root)
    return root


def main():
    vault_root = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_VAULT
    out_path = sys.argv[2] if len(sys.argv) > 2 else DEFAULT_OUT

    if not os.path.isdir(vault_root):
        print(f"error: vault root not found: {vault_root}", file=sys.stderr)
        sys.exit(1)

    tree = {"root": build_vault_tree(vault_root)}

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(tree, f, ensure_ascii=False, separators=(",", ":"))

    s = tree["root"]["stats"]
    print(
        f"wrote {out_path}: {s['collections']} collections, "
        f"{s['chapters']} chapters, {s['items']} items, {s['slides']} slides"
    )


if __name__ == "__main__":
    main()
