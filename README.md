# Village Lens 2.1 for Chrome and Edge

Highlight Myanmar place names in Burmese and English and jump from a passage to an interactive map. Village Lens compares names with local MIMU records and uses township and region mentions to narrow the results. Matching and encoding detection use rules and run in the browser.

This repository contains the unpacked Manifest V3 extension. No build step or API key is required. The MIMU workbook is a separate download.

## Update or install

- Already using 1.2 or 2.0? Extract the ZIP over the folder you loaded. Keep manifest.json in the same location. Open chrome://extensions or edge://extensions, click Reload on Village Lens, then refresh your article tabs. An import from 1.2 or 2.0 can be reused. Earlier versions will prompt for a fresh import.
- New installation? Extract the ZIP into a permanent location. Open your browser's extensions page, enable Developer mode, select Load unpacked and select the VillageLens folder containing manifest.json. Only load one copy.
- If prompted, select Myanmar_PCodes_Release_9.7_Jan2026_Countrywide.xlsm. Use the complete [Countrywide workbook](https://themimu.info/sites/themimu.info/files/documents/Myanmar_PCodes_Release_9.7_Jan2026_Countrywide.xlsm) from [MIMU](https://themimu.info/place-codes). The importer only reads worksheet values. Leave macros disabled. The index contains 66,659 active villages and 18,239 other records.

## Read and check an article

Click the extension icon or use the paste reader in Options. **Use example** runs a bilingual example. Gold marks a village, pale blue marks another place and teal marks the current selection. Click a highlight or use the arrows. The double arrow moves the panel, minus collapses it, and Escape clears the scan.

**Auto** opens the site setting. Confirm the hostname and grant access for that site. Future visits scan automatically. While the panel is collapsed, it rescans after content changes. During inspection click Rescan to refresh. Disable it in Options and refresh open tabs. The extension requests optional web access because sites are chosen at runtime. There is no default blanket access.

**Places** shows the MIMU record and nearby location cues. A township match can carry across paragraphs until another township or a new article starts. State or region names can narrow the candidates. Use See all to check alternatives. The extension can miss unusual spellings and short unmarked names. Mixed topics, sidebar content and quoted text can confuse context.

| Label | How to read it |
| --- | --- |
| High | One strong text match, often a named village and an explicit township. Verify before relying on it. |
| Medium | A weaker clue, such as a spelling variant, prior paragraph, conversion or standalone name. |
| Ambiguous | Conflicting clues or several candidates. Review the township, tract and PCode. Choose Use this pin on map for a one-time choice. |
| Town reference | The township's same-name town point. It gives area context and cannot establish the location of an event. |
| Saved / Selected | A spelling you saved locally or the record you chose for this scan. |

These labels are rules, not statistical probabilities. MIMU supplies coordinates for 54,604 villages. Of 356 active township entries, 350 have a unique matching town point by name and township code. Where no point exists, outside map links are labeled as name searches.

## Explore the map

**Map** includes numbered places with one resolved coordinate pair. Unresolved mentions stay in the list. Click the number to jump to the paragraph or the arrow in the list to inspect a record. Coincident pins share a marker. Click again to cycle through them. Use Fit to return to the whole article. Google Maps, OpenStreetMap, Earth and Copy are available on records with coordinates.

Offline starts with approximate 2019 township outlines. The historical 330 polygons can differ from the 2026 records. Street requests OpenStreetMap tiles. Satellite uses NASA Blue Marble, a low-detail regional overview, not live imagery. Some pages block outside tiles. Use the offline view or an external link if that happens.

## Correct a name

Select the exact wording on a webpage, right-click and choose **Find place in MIMU**. Or click **Correct match** on a result. In Find, edit the first field to search by another spelling or PCode. Use the second field for a township or region. Keep the third field set to the original spelling. Check the record, then click **Remember spelling**. Saved spellings apply across pages on this device. The reader skips obvious conflicts with an explicit township. Manage them under **Options → Remembered spellings → Forget**. Use a one-time pin choice for common names.

In Reading settings, choose automatic encoding, Unicode or Zawgyi. Automatic detection checks each text block for legacy character sequences. Short or mixed blocks can be misclassified. Only the internal text is converted.

## Scope and privacy

Matching, spelling corrections and the default map stay on the device. Article text is never sent to a remote recognition service. Online layers share the visible map area with their tile providers, who may also receive the website origin. Outside map links share the selected coordinates or search name. The extension does not save articles. Removing it clears its local data.

Scans cover ordinary selectable text in the main document and skip editors, frames, code blocks and images. For unsupported pages or PDFs paste text in Options. No OCR. Limits are about 450,000 characters, 12,000 blocks, 600 village mentions and 600 other places per scan.

## Sources and licenses

- [Myanmar Information Management Unit](https://themimu.info/place-codes), January 2026 PCodes v9.7. © MIMU 2026. Non-commercial use only under [MIMU terms](https://themimu.info/mimu-terms-conditions). Keep the workbook separate and consult MIMU before redistributing its geospatial data. Village Lens is independent.
- [geoBoundaries gbOpen MMR ADM3](https://www.geoboundaries.org/api/current/gbOpen/MMR/ADM3/), 2019, The Myanmar Analytics Project and USAID. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Coordinates rounded to five decimal places and properties reduced to names. Boundary ID MMR-ADM3-66882298.
- Online layers © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and [NASA GIBS](https://nasa-gibs.github.io/gibs-api-docs/), Blue Marble Shaded Relief and Bathymetry.
- [Google Myanmar Tools](https://github.com/google/myanmar-tools) 1.2.0, copyright 2017 Google LLC. Compiled with the package conversion rules only. See apache-2.0.txt.
- Leaflet 1.9.4 with bundled CSS and custom markers, BSD 2-Clause, see leaflet-LICENSE.txt. fflate 0.8.2, MIT, see fflate-LICENSE.txt.
