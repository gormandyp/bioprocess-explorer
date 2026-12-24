# Plan

Goal: a polished public site where a student clicks through an antibody plant and, at each step, sees a working model beside the real molecules. Public v1 target: August 2027, before ECH 4742 (Bioprocess Engineering & Bioseparations).

## Milestone 1: Protein A capture (this page)

- [x] Single HTML file, no build step, light and dark mode, works at phone width
- [x] PDB 1FC2 in 3Dmol.js; contact residues and histidines computed in the page
- [x] Langmuir isotherm with K<sub>d</sub> slider (nM and mg/mL)
- [x] Breakthrough curve from a lumped kinetic (LDF) model; DBC<sub>10</sub>, capacity used, load time
- [x] "How it's modeled" with live numbers, tagged parameter table, assumptions, glossary, references
- [x] Fit D<sub>e</sub> to one published point; compare with a second (−10%)
- [x] Node test suite (55 checks)
- [ ] **Preston:** open the page on your own computer and confirm the real 1FC2 structure loads and looks right (the build machine could not reach rcsb.org, so it was tested with a stand-in file)
- [ ] **Preston:** read every number in the parameter table against the two Cytiva PDFs yourself
- [ ] Publish with GitHub Pages

## Milestone 2: Bioreactor

- [x] `bioreactor.html`: Monod growth on glucose and O₂, death, glucose and O₂ balances, Luedeking–Piret antibody
- [x] k<sub>L</sub>a slider, oxygen ceiling line, oxygen budget bar, low-DO warning
- [x] Four synced small-multiple plots, pin-a-run comparison, day-by-day table
- [x] Two cell lines: published research clone, production clone fitted to 1 g/L
- [x] 3D IgG1 from CHO cells (1HZH), chains colored, Fc stem estimated, glycans
- [x] Pages linked; titer hand-off to Protein A capture
- [x] Node test suite (70 checks)
- [ ] **Preston:** confirm 1HZH loads and the orange Fc stem lands on the stem, not an arm (tested here only with a stand-in file)
- [ ] Check López-Meza 2016 yield units (abstract prints cells/mL; the page reads it as per g/L glucose) and the journal volume
- [ ] Find a cited K<sub>s</sub> for glucose and a death-rate value (both assumed now)

Next for this page: fed-batch feeding, a DO controller, lactate, and k<sub>L</sub>a from stirring and gas flow (van't Riet correlation, checking its valid range first).

## Guided course (`learn.html`)

- [x] 14 lessons over steps 1 and 3, each with a predict-first prompt, a short read and a live widget
- [x] Practice loop: each idea right twice in a row to clear; misses return with new numbers
- [x] Test me: scored runs over a lesson, everything unlocked, or what is due
- [x] Spaced review (1/3/7/16/40 days) and 3 mixed review checkpoints that must be passed at 80%
- [x] Tests (262), including a cross-check of shared formulas against BRX and PAX
- [ ] **Preston:** work through the first five lessons and say which explanations or questions felt off
- [ ] **Preston:** check the histidine pK<sub>a</sub> of about 6.0 against your biochem textbook (recalled, not re-checked)
- [ ] Add lessons as new plant pages are built (harvest, viral inactivation, polishing, UF/DF)
- [x] Spring 2027 classes: class tags, the **My classes** panel, 5 ECH 4744 lessons and 4 bridge lessons (see below)

## Open questions to check

- Cytiva Table 3 does not print units for K<sub>d</sub>. The page reads them as mg/mL. Confirm.
- The PrismA note says QB10 in the text but "load to 20% breakthrough" in a table. Which one applies to the 6 min number?
- The 2.4 min data-sheet value does not state a feed concentration (5 mg/mL is assumed).
- Compare the fitted D<sub>e</sub> (2.52 × 10⁻⁸ cm²/s) with published IgG pore diffusivities for agarose protein A resins (for example Hahn et al. 2005, *J. Chromatogr. A* 1093:98).
- The Glueckauf LDF factor and Carta & Jungbauer textbook form were recalled, not re-checked online.

## Next ideas for this page

- Elution: a pH slider that protonates the highlighted histidines and releases antibody
- Wash and cleaning (CIP) steps to make a full cycle and a productivity number
- A general rate model (pore diffusion inside the bead) to compare with the LDF shortcut
- Load a full IgG (PDB 1HZH) to show where the Fc sits on the whole antibody

## Later pages (Concept A roadmap)

1. **Bioreactor** (done: batch growth, oxygen, titer)
2. Harvest (centrifuge, depth filter)
3. **Protein A capture** (done)
4. Low-pH viral inactivation
5. Polishing (ion exchange)
6. UF/DF (tangential flow filtration)

## Spring 2027 classes in the course (plan, 2026-12-24)

Preston's spring schedule: **ECH 4744** (most important), ECH 3101, ECH 3264, COT 3502, CHM 2210. Goal: the course in `learn.html` should teach and drill what each of these classes covers, starting with ECH 4744, and show where each class shows up in the antibody plant.

What each class covers (checked against the UF catalog and a UF ChE syllabus):

| Class | Title | What it covers | Source |
|---|---|---|---|
| ECH 4744 | Pharmaceutical Bioengineering | Biologics: biomolecules, pH/pK<sub>a</sub> and pI, binding, protein expression and purification, enzyme kinetics, pharmacokinetics, antibodies | UF catalog; weekly topics from the Spring 2024 ECH 6937 "Pharmaceutical Bioengineering" syllabus (likely the graduate twin; not confirmed to match 4744) |
| ECH 3101 | Process Thermodynamics | First and second laws, classical and statistical thermo | UF catalog |
| ECH 3264 | Elementary Transport Phenomena | Flux laws (Fick, Fourier, Newton) and conservation of mass, energy, momentum | UF catalog |
| COT 3502 | Computer Model Formulation | Python: regression, NumPy, linear and nonlinear systems, integration, ODEs, PDEs | UF ChE Fall 2025 syllabus |
| CHM 2210 | Organic Chemistry 1 | Structure, synthesis and reactions of organic compounds (acids and bases, pK<sub>a</sub>) | UF catalog |

### Built (this PR)

1. **Class tags.** A `CLASSES` table in the engine (code, title, one-line scope, source). Every unit gets a `classes` list. Old lessons are tagged too (for example the Monod lesson is also COT 3502 and ECH 4744 material).
2. **"My classes" panel** on the course home: progress per class, and *Test me on this class*, which draws only that class's ideas (due ones first).
3. **New track: ECH 4744 Biologics basics**, open from day one (not locked behind the bioreactor track). Five lessons, each with predict-first, read, live widget, generated questions:
   - pH, pK<sub>a</sub> and charge (Henderson–Hasselbalch; fraction charged)
   - Net charge and pI of a peptide (side-chain pK<sub>a</sub> table, textbook values tagged)
   - Binding: K<sub>d</sub>, fraction bound, nM and mg/mL (reuses the capture-page isotherm)
   - Enzyme kinetics: Michaelis–Menten, and why it is the same curve as Monod
   - Pharmacokinetics: one-compartment model, half-life, clearance, repeat dosing
   - Then a review checkpoint mixing these with the histidine elution lesson.
4. **One bridge lesson per other class**, each tied to a model already in the app:
   - COT 3502: Euler vs exact growth, and why the bioreactor page uses RK4 (step-size slider, error readout)
   - ECH 3264: Fick's law and diffusion time L²/D in a resin bead (uses the fitted D<sub>e</sub>; explains "speed costs capacity")
   - ECH 3101: binding free energy, ΔG° = RT ln K<sub>d</sub> (K<sub>d</sub> in mol/L), and what a 10× tighter binder is worth in kJ/mol
   - CHM 2210: acid strength and pK<sub>a</sub>: which groups on a protein are charged at pH 7 and pH 3.5
5. **Tests**: 449 checks in `test/learn.test.js`, including every new formula against a hand calculation, a 600-seed sweep of every new question generator, and the class map. Every new formula was also re-derived independently in Python (Claude Science) and compared against the page's engine value by value — all agreed to machine precision.

Still for Preston to check:

- [ ] The ECH 4744 topic list comes from the **ECH 6937** syllabus, which looks like the graduate twin of 4744 but was not confirmed. Compare it with your own syllabus in January and tell me what to drop or add.
- [ ] The side-chain and terminal pK<sub>a</sub> table is recalled from Lehninger, not re-checked. Check it against your textbook (it is tagged "textbook" in the page's parameter table).
- [ ] Your schedule screenshot is cropped at the edges — say if a sixth class is missing.

### Later (not this PR)

- 4744 topics that need more than a formula: recombinant DNA and expression, immune system and antibody structure in 3D, viral clearance (step 4 page), glycosylation and quality.
- More COT 3502 lessons (regression to fit Monod data; PDE for the column) and ECH 3101 lessons as the semester goes.
