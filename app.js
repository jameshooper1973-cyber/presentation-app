/**
 * DeckForge - AI Presentation Generator
 *
 * Takes uploaded text documents and image batches and auto-produces
 * a feature-rich presentation webpage (Gamma-style).
 */

(function () {
  'use strict';

  // ===== DOM refs =====
  const uploadScreen = document.getElementById('upload-screen');
  const presentationScreen = document.getElementById('presentation-screen');

  const textDropZone = document.getElementById('text-drop-zone');
  const textFileInput = document.getElementById('text-file-input');
  const textFileBadge = document.getElementById('text-file-badge');

  const imageDropZone = document.getElementById('image-drop-zone');
  const imageFileInput = document.getElementById('image-file-input');
  const imagePreviewStrip = document.getElementById('image-preview-strip');

  const themeSelect = document.getElementById('theme-select');
  const layoutSelect = document.getElementById('layout-select');
  const animationSelect = document.getElementById('animation-select');

  const generateBtn = document.getElementById('generate-btn');
  const backBtn = document.getElementById('back-btn');
  const fullscreenBtn = document.getElementById('fullscreen-btn');
  const exportBtn = document.getElementById('export-btn');

  const presTitle = document.getElementById('pres-title');
  const presHeader = document.getElementById('pres-header');
  const progressFill = document.getElementById('progress-fill');
  const slideNav = document.getElementById('slide-nav');
  const slidesWrapper = document.getElementById('slides-wrapper');
  const keyboardHint = document.getElementById('keyboard-hint');

  // ===== State =====
  let textFile = null;
  let textContent = '';
  let imageFiles = [];
  let imageDataUrls = [];
  let currentSlideIndex = 0;
  let slideElements = [];

  // ===== File Upload Handling =====

  function setupDropZone(zone, input, onFiles) {
    zone.addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
      if (input.files.length) onFiles(input.files);
    });
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('drag-over');
    });
    zone.addEventListener('dragleave', () => {
      zone.classList.remove('drag-over');
    });
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files);
    });
  }

  function handleTextFiles(files) {
    const file = files[0];
    if (!file) return;
    textFile = file;
    textDropZone.classList.add('has-file');
    textFileBadge.hidden = false;
    textFileBadge.querySelector('.file-badge-name').textContent = file.name;

    const reader = new FileReader();
    reader.onload = (e) => {
      textContent = e.target.result;
      updateGenerateBtn();
    };
    reader.readAsText(file);
  }

  function removeTextFile() {
    textFile = null;
    textContent = '';
    textFileInput.value = '';
    textDropZone.classList.remove('has-file');
    textFileBadge.hidden = true;
    updateGenerateBtn();
  }

  function handleImageFiles(files) {
    const newFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    imageFiles = imageFiles.concat(newFiles);
    imageDropZone.classList.add('has-file');

    newFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        imageDataUrls.push(e.target.result);
        renderImagePreviews();
        updateGenerateBtn();
      };
      reader.readAsDataURL(file);
    });
  }

  function renderImagePreviews() {
    imagePreviewStrip.innerHTML = imageDataUrls
      .map((url, i) => `<img src="${url}" alt="Image ${i + 1}" />`)
      .join('');
  }

  function updateGenerateBtn() {
    generateBtn.disabled = !textContent.trim();
  }

  // Wire up uploads
  setupDropZone(textDropZone, textFileInput, handleTextFiles);
  setupDropZone(imageDropZone, imageFileInput, handleImageFiles);
  textFileBadge.querySelector('.file-badge-remove').addEventListener('click', (e) => {
    e.stopPropagation();
    removeTextFile();
  });

  // ===== Text Parsing =====

  /**
   * Parses text/markdown content into structured sections.
   * Recognizes:
   * - # H1 headings (title slide)
   * - ## H2 headings (section slides)
   * - ### H3 headings (sub-sections)
   * - Bullet lists (- or *)
   * - Numbered lists
   * - > Blockquotes
   * - **Bold** text
   * - Paragraphs separated by blank lines
   * - --- horizontal rules (slide breaks)
   */
  function parseDocument(text) {
    const lines = text.split('\n');
    const sections = [];
    let currentSection = null;

    function pushSection() {
      if (currentSection && (currentSection.title || currentSection.body.trim())) {
        sections.push(currentSection);
      }
    }

    function newSection(title, level) {
      pushSection();
      currentSection = { title: title || '', level: level || 2, body: '' };
    }

    // Start with a default section
    newSection('', 1);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Horizontal rule = explicit slide break
      if (/^---+\s*$/.test(line)) {
        newSection('', 2);
        continue;
      }

      // H1
      const h1 = line.match(/^#\s+(.+)/);
      if (h1) {
        newSection(h1[1].trim(), 1);
        continue;
      }

      // H2
      const h2 = line.match(/^##\s+(.+)/);
      if (h2) {
        newSection(h2[1].trim(), 2);
        continue;
      }

      // H3
      const h3 = line.match(/^###\s+(.+)/);
      if (h3) {
        if (currentSection.body) {
          currentSection.body += `<h3>${h3[1].trim()}</h3>\n`;
        } else {
          newSection(h3[1].trim(), 3);
        }
        continue;
      }

      // Everything else goes into body
      if (currentSection) {
        currentSection.body += line + '\n';
      }
    }

    pushSection();

    // Post-process: convert body markdown to HTML
    sections.forEach((sec) => {
      sec.bodyHtml = markdownBodyToHtml(sec.body.trim());
    });

    // If no headings found, split by paragraphs
    if (sections.length <= 1 && sections[0] && !sections[0].title) {
      return splitByParagraphs(text);
    }

    return sections;
  }

  /**
   * Fallback: split plain text into paragraph-based sections.
   */
  function splitByParagraphs(text) {
    const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim());
    if (paragraphs.length === 0) return [];

    const sections = [];

    // First paragraph becomes title
    const titleText = paragraphs[0].trim().split('\n')[0];
    sections.push({
      title: titleText.length > 120 ? titleText.slice(0, 120) + '...' : titleText,
      level: 1,
      body: paragraphs[0].trim(),
      bodyHtml: markdownBodyToHtml(paragraphs[0].trim()),
    });

    // Group remaining paragraphs into sections of 2-3
    const chunkSize = 2;
    for (let i = 1; i < paragraphs.length; i += chunkSize) {
      const chunk = paragraphs.slice(i, i + chunkSize);
      const firstLine = chunk[0].trim().split('\n')[0];
      const title = firstLine.length > 80 ? firstLine.slice(0, 80) + '...' : firstLine;

      sections.push({
        title: title,
        level: 2,
        body: chunk.join('\n\n'),
        bodyHtml: markdownBodyToHtml(chunk.join('\n\n')),
      });
    }

    return sections;
  }

  /**
   * Converts markdown body text to HTML.
   */
  function markdownBodyToHtml(text) {
    if (!text) return '';

    let html = text;

    // Escape HTML entities first
    html = html
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Re-enable blockquotes (after escaping >)
    // Process line by line for block elements
    const lines = html.split('\n');
    const processed = [];
    let inList = false;
    let listType = '';
    let inBlockquote = false;

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];

      // Blockquote
      if (line.match(/^&gt;\s?(.*)/)) {
        const content = line.replace(/^&gt;\s?/, '');
        if (!inBlockquote) {
          if (inList) {
            processed.push(`</${listType}>`);
            inList = false;
          }
          processed.push('<blockquote>');
          inBlockquote = true;
        }
        processed.push(content);
        continue;
      } else if (inBlockquote) {
        processed.push('</blockquote>');
        inBlockquote = false;
      }

      // Unordered list
      if (line.match(/^\s*[-*]\s+(.+)/)) {
        const content = line.replace(/^\s*[-*]\s+/, '');
        if (!inList || listType !== 'ul') {
          if (inList) processed.push(`</${listType}>`);
          processed.push('<ul>');
          inList = true;
          listType = 'ul';
        }
        processed.push(`<li>${content}</li>`);
        continue;
      }

      // Ordered list
      if (line.match(/^\s*\d+\.\s+(.+)/)) {
        const content = line.replace(/^\s*\d+\.\s+/, '');
        if (!inList || listType !== 'ol') {
          if (inList) processed.push(`</${listType}>`);
          processed.push('<ol>');
          inList = true;
          listType = 'ol';
        }
        processed.push(`<li>${content}</li>`);
        continue;
      }

      // Close list if open
      if (inList) {
        processed.push(`</${listType}>`);
        inList = false;
      }

      // H3 passthrough
      if (line.match(/^&lt;h3&gt;(.+)&lt;\/h3&gt;/)) {
        const h3content = line
          .replace(/^&lt;h3&gt;/, '')
          .replace(/&lt;\/h3&gt;$/, '');
        processed.push(`<h3>${h3content}</h3>`);
        continue;
      }

      // Empty line
      if (line.trim() === '') {
        processed.push('');
        continue;
      }

      // Regular paragraph line
      processed.push(line);
    }

    if (inList) processed.push(`</${listType}>`);
    if (inBlockquote) processed.push('</blockquote>');

    html = processed.join('\n');

    // Wrap loose text in paragraphs
    html = html
      .split('\n\n')
      .map((block) => {
        block = block.trim();
        if (!block) return '';
        if (
          block.startsWith('<ul>') ||
          block.startsWith('<ol>') ||
          block.startsWith('<blockquote>') ||
          block.startsWith('<h3>')
        ) {
          return block;
        }
        // Don't wrap if already wrapped
        if (block.startsWith('<p>')) return block;
        return `<p>${block.replace(/\n/g, '<br/>')}</p>`;
      })
      .join('\n');

    // Inline formatting
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/`(.+?)`/g, '<code>$1</code>');

    return html;
  }

  // ===== Presentation Generation =====

  function generatePresentation() {
    const theme = themeSelect.value;
    const layoutMode = layoutSelect.value;
    const animation = animationSelect.value;

    // Show loader
    generateBtn.querySelector('.btn-text').hidden = true;
    generateBtn.querySelector('.btn-loader').hidden = false;

    // Small delay for UX
    setTimeout(() => {
      const sections = parseDocument(textContent);
      if (sections.length === 0) {
        alert('Could not parse any content from the document. Please check the file.');
        generateBtn.querySelector('.btn-text').hidden = false;
        generateBtn.querySelector('.btn-loader').hidden = true;
        return;
      }

      buildSlides(sections, layoutMode, animation);
      applyTheme(theme);
      showPresentation(sections[0].title || 'Presentation');

      generateBtn.querySelector('.btn-text').hidden = false;
      generateBtn.querySelector('.btn-loader').hidden = true;
    }, 600);
  }

  function buildSlides(sections, layoutMode, animation) {
    slidesWrapper.innerHTML = '';
    slideElements = [];
    let imageIndex = 0;

    const decorationColors = ['purple', 'blue', 'pink'];

    sections.forEach((section, i) => {
      const slide = document.createElement('section');
      slide.className = 'slide';
      slide.setAttribute('data-animation', animation);
      slide.id = `slide-${i}`;

      const hasImage = imageIndex < imageDataUrls.length;
      const isTitle = section.level === 1 && i === 0;

      // Determine layout for this slide
      let layout = layoutMode;
      if (layout === 'auto') {
        if (isTitle) layout = hasImage ? 'background' : 'title';
        else if (hasImage) {
          // Alternate between side-by-side and background
          layout = i % 3 === 0 ? 'background' : i % 2 === 0 ? 'card' : 'side-by-side';
        } else {
          layout = 'content';
        }
      }

      if (!hasImage && (layout === 'side-by-side' || layout === 'background' || layout === 'card')) {
        layout = 'content';
      }

      // Add decorative blobs
      const deco1Color = decorationColors[i % 3];
      const deco2Color = decorationColors[(i + 1) % 3];
      const decoHtml = `
        <div class="slide-decoration slide-decoration--${deco1Color}"
             style="width:${300 + Math.random() * 200}px;height:${300 + Math.random() * 200}px;
                    top:${Math.random() * 60}%;left:${Math.random() * 60}%"></div>
        <div class="slide-decoration slide-decoration--${deco2Color}"
             style="width:${200 + Math.random() * 150}px;height:${200 + Math.random() * 150}px;
                    bottom:${Math.random() * 40}%;right:${Math.random() * 40}%"></div>
      `;

      const slideNum = `<div class="slide-number">${String(i + 1).padStart(2, '0')}</div>`;

      switch (layout) {
        case 'title':
          slide.classList.add('slide--title');
          slide.innerHTML = `
            ${decoHtml}${slideNum}
            <div class="slide-inner">
              <h1 class="anim-target">${escapeHtml(section.title)}</h1>
              ${section.bodyHtml ? `<div class="slide-subtitle anim-target delay-1">${getFirstParagraph(section.bodyHtml)}</div>` : ''}
              <div class="slide-accent-line anim-target delay-2"></div>
            </div>
          `;
          break;

        case 'background':
          slide.classList.add('slide--bg-image');
          const bgUrl = imageDataUrls[imageIndex++];
          slide.innerHTML = `
            <div class="slide-bg">
              <img src="${bgUrl}" alt="" />
              <div class="slide-bg-overlay"></div>
            </div>
            ${slideNum}
            <div class="slide-inner">
              <h2 class="anim-target">${escapeHtml(section.title)}</h2>
              <div class="slide-body anim-target delay-1">${section.bodyHtml || ''}</div>
            </div>
          `;
          break;

        case 'side-by-side': {
          const reverse = i % 2 === 0;
          slide.classList.add('slide--side-by-side');
          if (reverse) slide.classList.add('reverse');
          const imgUrl = imageDataUrls[imageIndex++];
          slide.innerHTML = `
            ${decoHtml}${slideNum}
            <div class="slide-inner">
              <div class="slide-text-col">
                <h2 class="anim-target">${escapeHtml(section.title)}</h2>
                <div class="slide-body anim-target delay-1">${section.bodyHtml || ''}</div>
              </div>
              <div class="slide-image-container anim-target delay-2 ${reverse ? '' : 'anim-right'}">
                <img src="${imgUrl}" alt="${escapeHtml(section.title)}" />
              </div>
            </div>
          `;
          break;
        }

        case 'card': {
          slide.classList.add('slide--card-grid');
          // Use up to 3 images for the card grid
          const cardImages = [];
          const maxCards = Math.min(3, imageDataUrls.length - imageIndex);
          for (let c = 0; c < maxCards; c++) {
            cardImages.push(imageDataUrls[imageIndex++]);
          }

          const cardsHtml = cardImages
            .map(
              (url, ci) =>
                `<div class="card-grid-item anim-target delay-${ci + 1}">
                  <img src="${url}" alt="" />
                  <div class="card-caption"></div>
                </div>`
            )
            .join('');

          slide.innerHTML = `
            ${decoHtml}${slideNum}
            <div class="slide-inner">
              <h2 class="anim-target">${escapeHtml(section.title)}</h2>
              ${section.bodyHtml ? `<div class="slide-body anim-target delay-1" style="text-align:center;max-width:700px;margin:0 auto">${section.bodyHtml}</div>` : ''}
              <div class="card-grid">${cardsHtml}</div>
            </div>
          `;
          break;
        }

        default:
          // content
          slide.classList.add('slide--content');
          slide.innerHTML = `
            ${decoHtml}${slideNum}
            <div class="slide-inner">
              ${section.title ? `<h2 class="anim-target">${escapeHtml(section.title)}</h2>` : ''}
              <div class="slide-body anim-target delay-1">${section.bodyHtml || ''}</div>
            </div>
          `;
      }

      slidesWrapper.appendChild(slide);
      slideElements.push(slide);
    });

    // Build navigation dots
    buildNavDots(sections.length);
  }

  function buildNavDots(count) {
    slideNav.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('button');
      dot.className = 'slide-nav-dot';
      dot.setAttribute('aria-label', `Go to slide ${i + 1}`);
      dot.addEventListener('click', () => scrollToSlide(i));
      slideNav.appendChild(dot);
    }
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    // Also set the bg on the presentation screen
    presentationScreen.style.background = `var(--bg)`;
  }

  function showPresentation(title) {
    uploadScreen.classList.remove('active');
    presentationScreen.classList.add('active');
    presTitle.textContent = title;
    currentSlideIndex = 0;

    // Init observers
    setTimeout(() => {
      setupIntersectionObserver();
      updateActiveSlide(0);
    }, 100);

    // Dismiss keyboard hint after 4s
    setTimeout(() => {
      keyboardHint.classList.add('hidden');
    }, 4000);
  }

  // ===== Navigation =====

  function scrollToSlide(index) {
    if (index < 0 || index >= slideElements.length) return;
    slideElements[index].scrollIntoView({ behavior: 'smooth' });
  }

  function updateActiveSlide(index) {
    currentSlideIndex = index;
    // Progress
    const pct = ((index + 1) / slideElements.length) * 100;
    progressFill.style.width = `${pct}%`;

    // Nav dots
    const dots = slideNav.querySelectorAll('.slide-nav-dot');
    dots.forEach((d, i) => d.classList.toggle('active', i === index));
  }

  function setupIntersectionObserver() {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = slideElements.indexOf(entry.target);
            if (idx !== -1) updateActiveSlide(idx);

            // Trigger animations
            entry.target.querySelectorAll('.anim-target').forEach((el) => {
              el.classList.add('visible');
            });
          }
        });
      },
      { threshold: 0.35 }
    );

    slideElements.forEach((slide) => observer.observe(slide));
  }

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (!presentationScreen.classList.contains('active')) return;

    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      scrollToSlide(currentSlideIndex + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      scrollToSlide(currentSlideIndex - 1);
    } else if (e.key === 'Escape') {
      goBack();
    }
  });

  // Header auto-hide on scroll
  let lastScrollY = 0;
  window.addEventListener('scroll', () => {
    if (!presentationScreen.classList.contains('active')) return;
    const y = window.scrollY;
    presHeader.classList.toggle('hidden', y > lastScrollY && y > 100);
    lastScrollY = y;
  });

  // ===== Buttons =====

  generateBtn.addEventListener('click', generatePresentation);

  backBtn.addEventListener('click', goBack);

  function goBack() {
    presentationScreen.classList.remove('active');
    uploadScreen.classList.add('active');
    document.documentElement.removeAttribute('data-theme');
    slidesWrapper.innerHTML = '';
    slideNav.innerHTML = '';
    window.scrollTo(0, 0);
  }

  fullscreenBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen();
    }
  });

  exportBtn.addEventListener('click', exportPresentation);

  // ===== Export =====

  function exportPresentation() {
    const theme = document.documentElement.getAttribute('data-theme') || 'modern-dark';
    const cssContent = document.querySelector('link[href="style.css"]');

    // Build a self-contained HTML file
    const html = `<!DOCTYPE html>
<html lang="en" data-theme="${theme}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(presTitle.textContent)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Playfair+Display:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>${getComputedStyles()}</style>
</head>
<body>
  <div class="progress-track"><div class="progress-fill" id="progress-fill"></div></div>
  <nav class="slide-nav" id="slide-nav"></nav>
  <main class="slides-wrapper">${slidesWrapper.innerHTML}</main>
  <script>
    (function(){
      var slides = document.querySelectorAll('.slide');
      var dots = document.getElementById('slide-nav');
      var fill = document.getElementById('progress-fill');
      var cur = 0;
      slides.forEach(function(_,i){
        var d = document.createElement('button');
        d.className = 'slide-nav-dot';
        d.onclick = function(){ slides[i].scrollIntoView({behavior:'smooth'}); };
        dots.appendChild(d);
      });
      var obs = new IntersectionObserver(function(es){
        es.forEach(function(e){
          if(e.isIntersecting){
            var idx = Array.from(slides).indexOf(e.target);
            cur = idx;
            fill.style.width = ((idx+1)/slides.length*100)+'%';
            dots.querySelectorAll('.slide-nav-dot').forEach(function(d,i){ d.classList.toggle('active',i===idx); });
            e.target.querySelectorAll('.anim-target').forEach(function(el){ el.classList.add('visible'); });
          }
        });
      },{threshold:0.35});
      slides.forEach(function(s){ obs.observe(s); });
      document.addEventListener('keydown',function(e){
        if(e.key==='ArrowDown'||e.key===' '){e.preventDefault();if(cur+1<slides.length)slides[cur+1].scrollIntoView({behavior:'smooth'});}
        if(e.key==='ArrowUp'){e.preventDefault();if(cur-1>=0)slides[cur-1].scrollIntoView({behavior:'smooth'});}
      });
    })();
  <\/script>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${presTitle.textContent.replace(/[^a-zA-Z0-9]/g, '_')}_presentation.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function getComputedStyles() {
    // Grab all stylesheets and inline them
    let css = '';
    try {
      for (const sheet of document.styleSheets) {
        try {
          for (const rule of sheet.cssRules) {
            css += rule.cssText + '\n';
          }
        } catch (e) {
          // Cross-origin stylesheet, skip
        }
      }
    } catch (e) {}

    // Add necessary overrides for standalone page
    css += `
      body { font-family: 'Inter', system-ui, sans-serif; background: var(--bg); color: var(--text); }
      .slides-wrapper { width: 100%; }
      .slide:first-child { padding-top: 4rem; }
      .pres-header { display: none; }
      .progress-track { position: fixed; top: 0; left: 0; right: 0; height: 3px; background: var(--border); z-index: 99; }
      .progress-fill { height: 100%; width: 0%; background: linear-gradient(90deg, #6366f1, #a855f7); transition: width 0.3s ease; }
    `;
    return css;
  }

  // ===== Utilities =====

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getFirstParagraph(html) {
    const match = html.match(/<p>(.*?)<\/p>/);
    return match ? match[1] : '';
  }
})();
