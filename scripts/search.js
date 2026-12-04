
/* =====================================================
   IZYAN MAISARAH PORTFOLIO
   WEBSITE-WIDE SEARCH ENGINE
===================================================== */

(() => {
    "use strict";

    /* ==========================================
       1. WEBSITE PAGES
    ========================================== */

    const PAGES = [
        { file: "index.html", name: "Home" },
        { file: "biodata.html", name: "Biodata" },
        { file: "education.html", name: "Education" },
        { file: "experience.html", name: "Experience" },
        { file: "family.html", name: "Family" },
        { file: "gallery.html", name: "Gallery" },
        { file: "contact.html", name: "Contact" }
    ];


    /* ==========================================
       2. SEARCH ELEMENTS
    ========================================== */

    const form = document.getElementById(
        "portfolioSearchForm"
    );

    const input = document.getElementById(
        "portfolioSearchInput"
    );

    const resultsBox = document.getElementById(
        "portfolioSearchResults"
    );


    if (!form || !input || !resultsBox) {
        return;
    }


    /* ==========================================
       3. SEARCHABLE CONTENT SELECTOR
    ========================================== */

    const CONTENT_SELECTOR = [
        "main section",
        "main article",
        "main [class*='card']",
        "main [class*='item']",
        "main h1",
        "main h2",
        "main h3",
        "main h4",
        "main p",
        "main li",
        "main td",
        "main figcaption",
        "main img[alt]"
    ].join(",");


    /* ==========================================
       4. NORMALIZE TEXT
    ========================================== */

    function normalizeText(text) {

        return text
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^\p{L}\p{N}\s@.+#-]/gu, " ")
            .replace(/\s+/g, " ")
            .trim();

    }


    /* ==========================================
       5. GET ELEMENT TEXT
    ========================================== */

    function getElementText(element) {

        if (element.tagName === "IMG") {

            return element.alt || "";

        }

        const clone = element.cloneNode(true);

        clone.querySelectorAll(
            "script, style, button, form, nav, footer"
        ).forEach(item => item.remove());

        return (
            clone.innerText ||
            clone.textContent ||
            ""
        )
            .replace(/\s+/g, " ")
            .trim();

    }


    /* ==========================================
       6. GET PAGE CONTENT
    ========================================== */

    function getSearchableElements(documentObject) {

        const main = documentObject.querySelector("main");

        if (!main) {
            return [];
        }

        return Array.from(
            main.querySelectorAll(CONTENT_SELECTOR)
        );

    }


    /* ==========================================
       7. PREPARE SEARCH TARGETS
    ========================================== */

    function prepareTargets(documentObject, pageName) {

        const elements = getSearchableElements(
            documentObject
        );

        const entries = [];

        elements.forEach((element, index) => {

            const text = getElementText(element);

            const normalized = normalizeText(text);

            if (!normalized || normalized.length < 2) {
                return;
            }

            /* FIND SECTION TITLE */

            const heading = element.matches("h1,h2,h3,h4")
                ? element
                : element.querySelector("h1,h2,h3,h4");

            const title = heading
                ? heading.textContent.trim()
                : text.slice(0, 65);

            /* FIND EXISTING ID OR CREATE TARGET ID */

            const targetId = element.id ||
                `search-hit-${index}`;

            entries.push({

                page: pageName,

                title: title || pageName,

                text: text,

                normalized: normalized,

                targetId: targetId,

                elementIndex: index

            });

        });

        return entries;

    }


    /* ==========================================
       8. BUILD SEARCH DATABASE
    ========================================== */

    let searchDatabase = null;

    async function buildSearchDatabase() {

        const allPages = await Promise.all(

            PAGES.map(async page => {

                try {

                    const response = await fetch(
                        page.file,
                        { cache: "no-store" }
                    );

                    if (!response.ok) {

                        throw new Error(
                            `Cannot load ${page.file}`
                        );

                    }

                    const html = await response.text();

                    const parsedDocument =
                        new DOMParser().parseFromString(
                            html,
                            "text/html"
                        );

                    const entries = prepareTargets(
                        parsedDocument,
                        page.name
                    );

                    return entries.map(entry => ({

                        ...entry,

                        file: page.file

                    }));

                } catch (error) {

                    console.error(
                        "Portfolio search error:",
                        page.file,
                        error
                    );

                    return [];

                }

            })

        );

        return allPages.flat();

    }


    /* ==========================================
       9. LOAD DATABASE ONCE
    ========================================== */

    function getDatabase() {

        if (!searchDatabase) {

            searchDatabase = buildSearchDatabase();

        }

        return searchDatabase;

    }


    /* ==========================================
       10. CREATE SEARCH SNIPPET
    ========================================== */

    function createSnippet(text, terms) {

        const normalized = normalizeText(text);

        let position = -1;

        for (const term of terms) {

            const found = normalized.indexOf(term);

            if (
                found !== -1 &&
                (position === -1 || found < position)
            ) {

                position = found;

            }

        }

        if (position === -1) {

            return text.slice(0, 120);

        }

        const start = Math.max(0, position - 45);

        const end = Math.min(
            text.length,
            position + 100
        );

        return (

            (start > 0 ? "..." : "") +

            text.slice(start, end) +

            (end < text.length ? "..." : "")

        );

    }


    /* ==========================================
       11. SEARCH ALL CONTENT
    ========================================== */

    function findResults(database, query) {

        const terms = normalizeText(query)
            .split(" ")
            .filter(Boolean);

        if (!terms.length) {
            return [];
        }

        const results = [];

        database.forEach(entry => {

            const matches = terms.every(term =>

                entry.normalized.includes(term)

            );

            if (!matches) {
                return;
            }

            /* CALCULATE RESULT RELEVANCE */

            let score = 0;

            terms.forEach(term => {

                if (
                    normalizeText(entry.title).includes(term)
                ) {

                    score += 5;

                }

                if (
                    entry.normalized.startsWith(term)
                ) {

                    score += 2;

                }

            });

            results.push({

                ...entry,

                score: score,

                snippet: createSnippet(
                    entry.text,
                    terms
                )

            });

        });


        /* SORT MOST RELEVANT RESULTS FIRST */

        results.sort((a, b) => {

            return b.score - a.score;

        });


        /* REMOVE DUPLICATE RESULT TEXT */

        const uniqueResults = [];

        const seen = new Set();

        results.forEach(result => {

            const key =

                result.file + "|" +
                result.targetId + "|" +
                result.normalized;

            if (!seen.has(key)) {

                seen.add(key);

                uniqueResults.push(result);

            }

        });

        return uniqueResults.slice(0, 15);

    }


    /* ==========================================
       12. DISPLAY RESULTS
    ========================================== */

    function displayResults(results, query) {

        resultsBox.replaceChildren();

        resultsBox.classList.add("is-visible");


        /* NO MATCHING RESULT */

        if (results.length === 0) {

            const message = document.createElement("div");

            message.className = "search-no-result";

            message.textContent =
                `No results found for "${query}".`;

            resultsBox.appendChild(message);

            return;

        }


        /* RESULT COUNTER */

        const summary = document.createElement("div");

        summary.className = "search-results-summary";

        summary.textContent =

            `${results.length} MATCHING RESULT` +

            (results.length === 1 ? "" : "S");

        resultsBox.appendChild(summary);


        /* RESULT LIST */

        results.forEach(result => {

            const link = document.createElement("a");

            link.className = "search-result-item";

            link.href =

                `${result.file}#${encodeURIComponent(
                    result.targetId
                )}`;


            /* RESULT CONTENT */

            const content = document.createElement("span");

            content.className = "search-result-copy";


            const title = document.createElement("strong");

            title.textContent = result.title;


            const page = document.createElement("small");

            page.textContent = result.page;


            const snippet = document.createElement("span");

            snippet.className = "search-result-snippet";

            snippet.textContent = result.snippet;


            const arrow = document.createElement("span");

            arrow.className = "search-result-arrow";

            arrow.textContent = "↗";


            content.append(
                title,
                page,
                snippet
            );

            link.append(
                content,
                arrow
            );

            resultsBox.appendChild(link);

        });

    }


    /* ==========================================
       13. RUN SEARCH
    ========================================== */

    let searchNumber = 0;

    async function runSearch() {

        const query = input.value.trim();

        if (!query) {

            resultsBox.replaceChildren();

            resultsBox.classList.remove("is-visible");

            return;

        }

        const currentSearch = ++searchNumber;

        resultsBox.classList.add("is-visible");

        const loading = document.createElement("div");

        loading.className = "search-no-result";

        loading.textContent = "Searching all portfolio pages...";

        resultsBox.replaceChildren(loading);


        try {

            const database = await getDatabase();

            if (currentSearch !== searchNumber) {
                return;
            }

            const results = findResults(
                database,
                query
            );

            displayResults(results, query);

        } catch (error) {

            console.error(error);

            const message = document.createElement("div");

            message.className = "search-no-result";

            message.textContent =
                "Unable to search. Please refresh the page.";

            resultsBox.replaceChildren(message);

        }

    }


    /* ==========================================
       14. SEARCH BUTTON
    ========================================== */

    form.addEventListener("submit", event => {

        event.preventDefault();

        runSearch();

    });


    /* ==========================================
       15. LIVE SEARCH
    ========================================== */

    input.addEventListener("input", () => {

        runSearch();

    });


    /* ==========================================
       16. CLOSE SEARCH RESULTS
    ========================================== */

    document.addEventListener("click", event => {

        const searchWrap = form.closest(
            ".portfolio-search-wrap"
        );

        if (
            searchWrap &&
            !searchWrap.contains(event.target)
        ) {

            resultsBox.classList.remove("is-visible");

        }

    });


    /* ==========================================
       17. ESCAPE KEY
    ========================================== */

    input.addEventListener("keydown", event => {

        if (event.key === "Escape") {

            resultsBox.classList.remove("is-visible");

            input.blur();

        }

    });


    /* ==========================================
       18. CREATE TARGETS ON CURRENT PAGE
    ========================================== */

    function createCurrentPageTargets() {

        const currentElements = getSearchableElements(
            document
        );

        currentElements.forEach((element, index) => {

            if (!element.id) {

                element.id = `search-hit-${index}`;

            }

        });

    }


    /* ==========================================
       19. SCROLL TO SEARCH TARGET
    ========================================== */

    function scrollToSearchTarget() {

        if (!window.location.hash) {
            return;
        }

        let targetId;

        try {

            targetId = decodeURIComponent(
                window.location.hash.slice(1)
            );

        } catch {

            targetId = window.location.hash.slice(1);

        }

        const target = document.getElementById(targetId);

        if (!target) {
            return;
        }

        target.scrollIntoView({

            behavior: "smooth",

            block: "center"

        });

        target.classList.add(
            "search-target-highlight"
        );

        window.setTimeout(() => {

            target.classList.remove(
                "search-target-highlight"
            );

        }, 2000);

    }


    /* ==========================================
       20. INITIALIZE
    ========================================== */

    createCurrentPageTargets();

    window.addEventListener(
        "load",
        scrollToSearchTarget
    );

})();
