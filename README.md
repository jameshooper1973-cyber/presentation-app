# DeckForge - AI Presentation Generator

A browser-based app that takes an uploaded text document and image batch and auto-produces a feature-rich presentation webpage, similar to what [Gamma](https://gamma.app) creates.

## Features

- **Document Parsing**: Upload `.txt` or `.md` files with headings, bullet lists, blockquotes, bold text, and more. The parser automatically splits content into slides based on markdown headings (`#`, `##`, `###`) and horizontal rules (`---`).
- **Image Batch Upload**: Drag-and-drop or browse for multiple images. Images are automatically distributed across slides using smart layout algorithms.
- **6 Themes**: Modern Dark, Modern Light, Gradient Sunset, Gradient Ocean, Minimal, and Bold.
- **4 Image Layout Modes**:
  - **Auto** - intelligently alternates between side-by-side, background cover, and card grid layouts
  - **Side by Side** - text and image placed in a two-column layout
  - **Background Cover** - image used as a full-bleed background with text overlay
  - **Card Grid** - images displayed in a responsive card grid
- **Scroll Animations**: Fade Up, Slide In, Zoom, or None. Elements animate into view as you scroll.
- **Keyboard Navigation**: Use arrow keys or spacebar to navigate between slides.
- **Progress Bar**: Fixed progress indicator showing current position in the presentation.
- **Navigation Dots**: Click to jump to any slide.
- **Fullscreen Mode**: Present in fullscreen with one click.
- **Export to HTML**: Download a self-contained HTML file with all styles and images embedded (as data URLs), ready to share or host anywhere.
- **Responsive Design**: Works on desktop and mobile.
- **Zero Dependencies**: Pure HTML, CSS, and JavaScript. No build step required.

## Getting Started

1. Open `index.html` in any modern browser.
2. Upload a text document (`.txt` or `.md`).
3. Optionally upload images.
4. Choose a theme, layout mode, and animation style.
5. Click **Generate Presentation**.

### Document Format Tips

Structure your document with markdown headings for best results:

```markdown
# My Presentation Title

## Introduction

This is the first content slide. You can use **bold** and *italic* text.

- Bullet point one
- Bullet point two
- Bullet point three

## Key Findings

> This is a blockquote that will be styled prominently.

1. First numbered item
2. Second numbered item

---

## Conclusion

Final thoughts go here.
```

## Tech Stack

- Vanilla HTML5, CSS3, JavaScript (ES6+)
- Google Fonts (Inter + Playfair Display)
- No frameworks, no build tools, no server required

## Browser Support

- Chrome 80+
- Firefox 75+
- Safari 14+
- Edge 80+
