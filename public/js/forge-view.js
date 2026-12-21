export function renderSketches(el, { list, total, activeId, onSelect }) {
  el.forgeCountLabel.textContent = `${list.length} of ${total} sketches`;
  el.forgeSketchGrid.innerHTML = '';

  for (const sk of list) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `sketch-card${sk.id === activeId ? ' is-selected' : ''}`;
    card.setAttribute('role', 'option');
    card.setAttribute('aria-selected', String(sk.id === activeId));

    const title = document.createElement('span');
    title.className = 'sketch-card-title';
    title.textContent = sk.name;

    const meta = document.createElement('span');
    meta.className = 'sketch-card-meta mono-num';
    meta.textContent = `${sk.style} · ${sk.mood} · ${sk.bpm} BPM · ${sk.key}`;

    const desc = document.createElement('span');
    desc.className = 'sketch-card-desc';
    desc.textContent = sk.grooveNote;

    card.append(title, meta, desc);
    card.addEventListener('click', () => onSelect(sk));
    el.forgeSketchGrid.appendChild(card);
  }
}

export function renderSpotlight(
  el,
  { sk, variant, canUndo, branches, onBranch },
) {
  el.forgeActiveName.textContent =
    sk.name + (variant > 0 ? ` (Var ${variant})` : '');
  el.forgeActiveMeta.textContent = `${sk.style} · ${sk.mood} · ${sk.bpm} BPM · ${sk.key}`;
  el.forgeActiveGroove.textContent = sk.grooveNote;
  el.forgeChordPreview.replaceChildren(
    ...sk.chords.map((chord) => {
      const cell = document.createElement('span');
      cell.textContent = chord.symbol;
      return cell;
    }),
  );
  el.forgeUndoBtn.disabled = !canUndo;

  // Branches list

  el.forgeBranchesRow.classList.toggle('is-hidden', branches.length === 0);
  el.forgeBranchesList.innerHTML = '';
  branches.forEach((br, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shortcut-btn mono-num';
    btn.textContent = `${idx + 1}. ${br.label}`;
    btn.addEventListener('click', () => {
      onBranch(br);
    });
    el.forgeBranchesList.appendChild(btn);
  });
}
