import { buildMenu, labelOverrides } from "./menu.js";
import { themeText, hostText } from "./i18n.js";
import { hostAppearance } from "./hostAppearance.js";
import { svgIcon as createSvgIcon } from "./icons.js";

const accountMenu = [
  ["qr", "cardMenuQRCode"],
  ["uri", "cardMenuCopyURI"],
  ["link", "cardMenuCopyLink"],
  ["edit", "cardMenuEdit"],
  ["delete", "cardMenuDelete"],
];

const modes = [
  ["grouped", "viewModeGrouped"],
  ["flat", "viewModeFlat"],
];

const sorts = [
  ["oldest-first", "sortOldestFirst"],
  ["newest-first", "sortNewestFirst"],
  ["name-asc", "sortServiceNameAsc"],
  ["name-desc", "sortServiceNameDesc"],
  ["account-asc", "sortAccountNameAsc"],
  ["account-desc", "sortAccountNameDesc"],
];

const groupSorts = [
  ["name-asc", "groupSortNameAsc"],
  ["name-desc", "groupSortNameDesc"],
];

const sidebarTools = [
  ["account-add", "fabAddSecret", "plus"],
  ["import", "fabImport", "import"],
  ["export", "fabExport", "export"],
  ["backup", "fabBackup", "restore"],
  ["tools", "fabTools", "toolbox"],
  ["appearance", "appearanceTitle", "sliders"],
];

const actions = {
  login: ["host", "login", "loginSubmitBtn"],
  retry: ["refresh", "", "retry"],
  add: ["host", "account-add", "emptyAddBtn"],
  clear: ["clear", "", "searchClearAriaLabel"],
  hidden: ["host", "hidden-accounts", "pageHiddenAccounts"],
  queue: ["host", "offline-queue", "offlineQueueView"],
  queueRetry: ["host", "offline-queue-status-retry", "restoreRefresh"],
  update: ["reload", "update", "update"],
};

const reasons = {
  "authentication-required": "loginSubmitBtn",
  "write-busy-reclick": "coreHotpWriteBusy",
  offline: "coreHotpCopyOffline",
  "clipboard-failed": "copyFailed",
  "reservation-rejected": "coreHotpRejected",
  "operation-pending-account-changed": "coreHotpAccountChangedPending",
  "counter-limit": "coreHotpLimit",
  "reconciliation-failed": "coreHotpReconcileFailed",
  "not-ready": "coreCodeUpdating",
  "stale-target": "coreCodeUpdating",
  expired: "coreCodeUpdating",
  "clock-changed": "coreCodeUpdating",
};

const hotpStates = {
  pending: "coreHotpStatePending",
  confirmed: "coreHotpStateConfirmed",
  rejected: "coreHotpStateRejected",
  copied: "coreHotpStateCopied",
  failed: "coreHotpStateFailed",
};

function resolved(operation) {
  if (
    operation.status !== "settled" ||
    operation.clipboard !== "copied" ||
    operation.reservation !== "confirmed" ||
    (operation.reason === "local-refresh-failed" &&
      operation.reconciliation !== "succeeded")
  )
    return false;
  return (
    (operation.localCommit === "committed" &&
      operation.recovery === "none" &&
      ["not-needed", "succeeded"].includes(operation.reconciliation)) ||
    (operation.reconciliation === "succeeded" &&
      operation.recovery === "reconciled")
  );
}

let sequence = 0;

export function mount({ root, sdk, appearance = {}, signal }) {
  if (!root || !sdk || signal?.aborted) return { update() {}, unmount() {} };
  const document = root.ownerDocument;
  const window = document.defaultView;
  const route = "#/theme/tactile-vault/";
  const events = new window.AbortController();
  const listen = (target, type, handler, capture = false) =>
    target.addEventListener(type, handler, { signal: events.signal, capture });

  let live = true;
  let snapshot = sdk.getSnapshot();
  let settings = {};
  let lang = "en";
  let openMenu = null;
  let sortOpen = false;
  let lastMenu = "";
  let lastAppearance = "";
  let noticeTimer = null;
  let noticeGeneration = 0;

  const cards = new Map();
  const sections = new Map();
  const stateRows = new Map();
  const operationRows = new Map();
  const menuGroups = new Map();
  const menuEntries = new Map();
  const sideFamilyButtons = new Map();
  const pillFamilyButtons = new Map();

  const text = (key, params) => themeText(lang, key, params);
  const t = (key, params) => hostText(sdk, key, params);

  function h(tag, attributes = {}, ...children) {
    const [name, ...classes] = tag.split(".");
    const node = document.createElement(name);
    if (classes.length) node.className = classes.join(" ");
    for (const [key, value] of Object.entries(attributes))
      if (/^(data-|aria-|role$)/.test(key)) node.setAttribute(key, value);
      else node[key] = value;
    node.append(...children);
    return node;
  }

  const svgIcon = (name) => createSvgIcon(document, name);

  const button = (classes, action, value = "", ...children) =>
    h(
      "button." + classes,
      { type: "button", "data-action": action, "data-value": value },
      ...children,
    );

  function setText(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }

  function setAttr(node, name, value) {
    if (node.getAttribute(name) !== value) node.setAttribute(name, value);
  }

  function syncChildren(parent, nodes) {
    nodes.forEach((node, index) => {
      if (parent.children[index] !== node)
        parent.insertBefore(node, parent.children[index] || null);
    });
    while (parent.children.length > nodes.length)
      parent.lastElementChild.remove();
  }

  function keepFocus(node) {
    if (!snapshot.host.dialogOpen && node.contains(document.activeElement))
      manage.focus({ preventScroll: true });
  }

  function setAction(node, [action = "", value = "", labelKey] = []) {
    if (!action) keepFocus(node);
    node.hidden = !action;
    Object.assign(node.dataset, { action, value });
    setText(node, labelKey ? t(labelKey) : "");
  }

  const translate = (choices) => choices.map(([id, key]) => [id, t(key)]);

  function field(setting) {
    const title = h("span.tv-field-label");
    const input = h("select.tv-select", { "data-setting": setting });
    return { title, input, label: h("label.tv-field", {}, title, input) };
  }

  function fillField(control, title, choices, value) {
    setText(control.title, title);
    const signature = JSON.stringify(choices);
    if (control.input.dataset.choices !== signature) {
      control.input.replaceChildren(
        ...choices.map(([id, label]) =>
          h("option", { value: id, textContent: label }),
        ),
      );
      control.input.dataset.choices = signature;
    }
    if (control.input.value !== value) control.input.value = value;
  }

  // ========== 1. Top Precision Instrument Header ==========
  const brand = h(
    "h1.tv-brand",
    {},
    h("span", { textContent: "2FA // VAULT" }),
    h("span.tv-led-dot", { "aria-hidden": "true" }),
  );
  const chip = h("span.tv-chip", { textContent: "AES-256" });
  const brandGroup = h("div.tv-brand-group", {}, brand, chip);

  const search = h("input.tv-search-input", {
    type: "search",
    autocomplete: "off",
    spellcheck: false,
    "data-lpignore": "true",
    "data-1p-ignore": "true",
    "data-bwignore": "true",
  });
  const kbd = h("kbd.tv-kbd", { "aria-hidden": "true", textContent: "⌘K" });
  const clear = button("tv-clear", "clear", "", "×");
  const searchForm = h(
    "form.tv-search",
    { role: "search" },
    h("span.tv-search-icon", { "aria-hidden": "true" }, svgIcon("search")),
    search,
    kbd,
    clear,
  );

  // Direct segmented mode toggle
  const segGrouped = button("tv-seg-btn", "mode", "grouped");
  const segFlat = button("tv-seg-btn", "mode", "flat");
  const segmented = h(
    "div.tv-segmented",
    { role: "group" },
    segGrouped,
    segFlat,
  );

  // Sort & display popover (contains .tv-toolbar with native selects)
  const service = field("service");
  const mode = field("mode");
  const sort = field("sort");
  const groupSort = field("groupSort");
  const toolbar = h(
    "div.tv-toolbar.tv-sort-popover",
    { id: "tv-sort-" + ++sequence, hidden: true },
    service.label,
    mode.label,
    sort.label,
    groupSort.label,
  );
  const sortLabel = h("span.tv-sort-label");
  const sortTrigger = button(
    "tv-btn.tv-sort-trigger",
    "sort-toggle",
    "",
    svgIcon("sort"),
    sortLabel,
  );
  sortTrigger.setAttribute("aria-expanded", "false");
  sortTrigger.setAttribute("aria-controls", toolbar.id);
  const sortWrap = h("div.tv-sort-wrap", {}, sortTrigger, toolbar);

  const schemeIconMoon = svgIcon("moon");
  const schemeIconSun = svgIcon("sun");
  const schemeBtn = button(
    "tv-btn.is-icon",
    "scheme",
    "",
    schemeIconMoon,
    schemeIconSun,
  );

  const manage = button("tv-btn", "route");

  const scanLabel = h("span");
  const scanPrimary = button(
    "tv-btn.is-primary.tv-desktop-only",
    "host",
    "scan-import",
    svgIcon("qr"),
    scanLabel,
  );

  const headerControls = h(
    "div.tv-header-controls",
    {},
    segmented,
    sortWrap,
    schemeBtn,
    manage,
    scanPrimary,
  );

  const header = h(
    "header.tv-header",
    {},
    h("div.tv-header-inner", {}, brandGroup, searchForm, headerControls),
  );

  // ========== 2. Left 220px Navigation Rail (Desktop) ==========
  const sideHeadingText = h("span");
  const familyNav = h("nav.tv-family-nav");
  const sideUpper = h(
    "div.tv-sidebar-upper",
    {},
    h(
      "div.tv-sidebar-heading",
      {},
      sideHeadingText,
      h("span.tv-sidebar-dot", { "aria-hidden": "true" }),
    ),
    familyNav,
  );

  const toolsHeadingText = h("span");
  const sideToolNodes = sidebarTools.map(([actionId, labelKey, iconName]) => {
    const label = h("span");
    const node = button(
      "tv-sidebar-tool",
      "host",
      actionId,
      svgIcon(iconName),
      label,
    );
    return { actionId, labelKey, label, node };
  });
  const sideLower = h(
    "div.tv-sidebar-lower",
    {},
    h("div.tv-sidebar-heading", {}, toolsHeadingText),
    h("div.tv-sidebar-tools", {}, ...sideToolNodes.map((item) => item.node)),
  );
  const sidebar = h("aside.tv-sidebar", {}, sideUpper, sideLower);

  // ========== 3. Main Content Column ==========
  const pillsNav = h("nav.tv-pills");
  const notice = h("p.tv-notice", { role: "status", hidden: true });
  const states = h("section.tv-states");
  const operationsTitle = h("h2.tv-panel-title");
  const operations = h("section.tv-panel.tv-operations");
  const accountsTitle = h("h2.tv-sr-only", { tabIndex: -1 });
  const found = h("p.tv-found");
  const emptyTitle = h("h3.tv-empty-title");
  const emptyText = h("p");
  const emptyAction = button("tv-btn.is-primary", "refresh");
  const empty = h("div.tv-empty", {}, emptyTitle, emptyText, emptyAction);
  const groupList = h("div.tv-groups");
  const accountsPage = h(
    "section.tv-page",
    {},
    accountsTitle,
    pillsNav,
    found,
    empty,
    groupList,
  );

  const manageTitle = h("h2.tv-page-title", { tabIndex: -1 });
  const menu = h("div.tv-menu");
  const schemeMenuEntry = button("tv-menu-entry", "scheme");
  const managePage = h("section.tv-page", { hidden: true }, manageTitle, menu);

  const main = h(
    "main.tv-main",
    {},
    notice,
    states,
    operations,
    accountsPage,
    managePage,
  );

  const shell = h("div.tv-shell", {}, sidebar, main);

  // ========== 4. Hardware Status Footer ==========
  const version = h("span.tv-version");
  const external = { target: "_blank", rel: "noopener noreferrer" };
  const update = h("a.tv-link.tv-update", external);
  const links = [
    ["documentation", "pageDocumentation"],
    ["extension", "pageBrowserExtension"],
    ["feedback", "pageFeedback"],
    ["source", "aboutSourceCode"],
  ].map(([key, labelKey]) => ({
    key,
    labelKey,
    node:
      key === "extension"
        ? button("tv-link", "host", key)
        : h("a.tv-link", external),
  }));
  const footer = h(
    "footer.tv-footer",
    {},
    h("div.tv-footer-head", {}, version, update),
    h("div.tv-footer-links", {}, ...links.map((link) => link.node)),
  );

  // ========== 5. Mobile Floating 5-Slot Hardware Dock ==========
  const dockSlots = [
    { kind: "host", value: "scan-import", labelKey: "fabScanQR", icon: "qr" },
    { kind: "host", value: "tools", labelKey: "fabTools", icon: "toolbox" },
    {
      kind: "route",
      value: "",
      labelKey: "manage",
      icon: "plus",
      center: true,
    },
    { kind: "host", value: "backup", labelKey: "fabBackup", icon: "restore" },
    {
      kind: "host",
      value: "settings:security",
      labelKey: "fabSettings",
      icon: "settings",
    },
  ].map((slot) => {
    const label = slot.center ? null : h("span");
    const node = slot.center
      ? button("tv-dock-center", slot.kind, slot.value, svgIcon(slot.icon))
      : button("tv-dock-btn", slot.kind, slot.value, svgIcon(slot.icon), label);
    return { ...slot, label, node };
  });
  const dock = h("nav.tv-dock", {}, ...dockSlots.map((slot) => slot.node));

  const surface = h("div.tv-theme", {}, header, shell, footer, dock);
  root.append(surface);

  // Clear the code-rollover animation after it settles, without forcing layout per card.
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function finishCodeAnimation({ target }) {
    if (target.classList?.contains("tv-code-value")) {
      target.classList.remove("is-new");
    }
  }
  listen(surface, "animationend", finishCodeAnimation);
  listen(surface, "animationcancel", finishCodeAnimation);

  const account = (id) =>
    snapshot.library.accounts.find((item) => item.ref.id === id);

  // ---- Messages and command results ----
  function say(message, kind = "info") {
    window.clearTimeout(noticeTimer);
    setText(notice, message);
    notice.dataset.kind = kind;
    notice.hidden = !message;
    if (message)
      noticeTimer = window.setTimeout(
        () => (notice.hidden = true),
        kind === "error" ? 8000 : 4000,
      );
  }

  function explain(reason) {
    if (reasons[reason]) return t(reasons[reason]);
    return text(/unavailable/.test(reason) ? "unavailable" : "failed");
  }

  function facts(operation) {
    const state = (value) => t(hotpStates[value] || "coreHotpStateUnknown");
    let attention = t("coreHotpReconcile");
    if (operation.reconciliation === "running") attention = text("waiting");
    else if (
      operation.reconciliation === "failed" ||
      operation.recovery === "retry-reconcile"
    )
      attention = t("coreHotpReconcileFailed");
    else if (
      operation.clipboard === "failed" &&
      operation.reservation === "confirmed"
    )
      attention = t("coreHotpCopyFailedAdvanced");
    else if (resolved(operation)) attention = "";
    return [
      t("coreHotpClipboardState", { state: state(operation.clipboard) }),
      t("coreHotpReservationState", { state: state(operation.reservation) }),
      attention,
    ]
      .filter(Boolean)
      .join(" · ");
  }

  function observe(promise, success = "", operationId = null) {
    const session = snapshot.epochs.session;
    const generation = ++noticeGeneration;
    Promise.resolve(promise).then(
      (result) => {
        if (
          !live ||
          generation !== noticeGeneration ||
          snapshot.epochs.session !== session ||
          /invalidated/.test(result?.reason)
        )
          return;
        const checked = snapshot.host.operations?.find(
          (operation) => operation.operationId === operationId,
        );
        const kind = (done) => (done ? "info" : "error");
        if (checked && result?.status === "committed")
          say(facts(checked), kind(resolved(checked)));
        else if (result?.reservation && result.reservation !== "not-attempted")
          say(facts(result), kind(resolved(result)));
        else if (result?.clipboard === "copied") say(success);
        else if (result?.clipboard) say(explain(result.reason), "error");
        else if (["rejected", "unknown"].includes(result?.status))
          say(explain(result.reason), "error");
        else if (success && ["committed", "loaded"].includes(result?.status))
          say(success);
      },
      () => live && say(text("failed"), "error"),
    );
  }

  function closeSortPopover(restoreFocus = false) {
    if (!sortOpen) return;
    sortOpen = false;
    toolbar.hidden = true;
    sortTrigger.setAttribute("aria-expanded", "false");
    sortTrigger.classList.remove("is-active");
    if (restoreFocus && sortTrigger.isConnected) sortTrigger.focus();
  }

  function toggleSortPopover() {
    if (sortOpen) return closeSortPopover(true);
    closeMenu(false);
    sortOpen = true;
    toolbar.hidden = false;
    sortTrigger.setAttribute("aria-expanded", "true");
    sortTrigger.classList.add("is-active");
  }

  function host(request, trigger) {
    closeMenu(false);
    closeSortPopover(false);
    const stable = [header, sidebar, managePage, footer, dock].some((part) =>
      part.contains(trigger),
    );
    const card = cards.get(trigger.closest("[data-account]")?.dataset.account);
    const returnFocus = card?.trigger || (stable ? trigger : manage);
    const flow = sdk.host.open(request, { returnFocus });
    if (flow.status === "rejected") return say(explain(flow.reason), "error");
    observe(flow.closed);
    flow.closed.then(() => {
      const active = document.activeElement;
      if (
        live &&
        !snapshot.host.dialogOpen &&
        (!active || active === document.body)
      )
        (managePage.hidden ? accountsTitle : manageTitle).focus();
    });
  }

  function copy(id, slot) {
    const read = sdk.otp.readCopyTarget(id, slot);
    if (read.status !== "ready") return say(explain(read.reason), "error");
    const card = cards.get(id);
    if (card) {
      card.code.classList.remove("is-new");
      setText(slot === "next" ? card.nextValue : card.code, read.target.value);
    }
    const name = account(id)?.service.label || "";
    const key = slot === "next" ? "coreCopiedNextService" : "coreCopiedService";
    observe(sdk.otp.copy(read.target), t(key, { name }));
  }

  // ---- Account cards (1:1 Tactile Vault open-face module) ----
  function createCard(id) {
    const card = {
      icon: h("span.tv-avatar", { "aria-hidden": "true" }),
      service: h("h3.tv-service"),
      hotpTag: h("span.tv-hotp-tag", { textContent: "HOTP", hidden: true }),
      label: h("p.tv-account"),
      trigger: button("tv-menu-trigger", "menu", "", "⋮"),
      actions: h("div.tv-account-menu", { id: "tv-menu-" + ++sequence }),
      items: accountMenu.map(([action]) =>
        button(
          "tv-menu-item" + (action === "delete" ? ".is-danger" : ""),
          action,
        ),
      ),
      code: h("span.tv-code-value"),
      nextLabel: h("span.tv-sr-only"),
      nextValue: h("span.tv-next-value"),
      hotpCounter: h("span.tv-hotp-counter", { hidden: true }),
      time: h("span.tv-time"),
      fill: h("span.tv-progress-fill"),
      status: h("p.tv-code-status"),
      account: null,
      previous: "",
      lastSecond: null,
      lastExpiring: null,
      lastWidth: "",
    };
    card.actions.hidden = true;
    card.actions.append(...card.items);
    card.trigger.setAttribute("aria-expanded", "false");
    card.trigger.setAttribute("aria-controls", card.actions.id);
    card.copyButton = button("tv-code", "copy", "", card.code);
    card.next = button("tv-next", "next", "", card.nextLabel, card.nextValue);
    card.progress = h("div.tv-progress", { "aria-hidden": "true" }, card.fill);
    card.progressRow = h("div.tv-progress-row", {}, card.progress, card.time);
    card.node = h(
      "article.tv-card",
      { "data-account": id },
      h(
        "div.tv-card-head",
        {},
        card.icon,
        h(
          "div.tv-names",
          {},
          h("div.tv-service-row", {}, card.service, card.hotpTag),
          card.label,
        ),
        card.trigger,
        card.actions,
      ),
      h("div.tv-otp-row", {}, card.copyButton, card.next, card.hotpCounter),
      card.progressRow,
      card.status,
    );
    return card;
  }

  function updateCard(card, item, animate = false) {
    const name = item.service.label;
    const isHotp = item.type === "HOTP";
    card.account = item;
    if (card.node.dataset.type !== item.type)
      card.node.dataset.type = item.type;
    setText(card.service, name);
    card.hotpTag.hidden = !isHotp;
    setText(card.label, item.accountLabel);
    if (card.service.title !== name) card.service.title = name;
    if (card.label.title !== item.accountLabel)
      card.label.title = item.accountLabel;
    card.label.hidden = !item.accountLabel;
    setAvatar(card.icon, item.service);
    setAttr(
      card.trigger,
      "aria-label",
      `${t("cardMenuTriggerTitle")} · ${name}`,
    );
    card.items.forEach((entry, index) =>
      setText(entry, t(accountMenu[index][1])),
    );
    const value = item.otp.current?.value || "······";
    if (card.previous && card.previous !== value) {
      card.code.classList.toggle("is-new", animate && card.code.isConnected);
    }
    card.previous = value;
    setText(card.code, value);
    const availability = item.otp.current?.copyAvailability;
    card.copyButton.disabled = availability !== "ready";
    setAttr(
      card.copyButton,
      "aria-label",
      `${t("copyOtpBtnAriaLabel")} · ${name} ${item.accountLabel}`.trim(),
    );
    card.next.hidden = card.progressRow.hidden = isHotp;
    card.hotpCounter.hidden = !isHotp;
    if (isHotp) {
      const counterText = `${t("transferCounter")} ${item.counter}`;
      setText(card.hotpCounter, counterText);
      setText(card.time, counterText);
    }
    card.next.disabled = item.otp.next?.copyAvailability !== "ready";
    const nextTitle = t("copyNextOtpBtnTitle");
    if (card.next.title !== nextTitle) card.next.title = nextTitle;
    setAttr(card.next, "aria-label", `${nextTitle} · ${name}`);
    setText(card.nextLabel, text("next"));
    setText(card.nextValue, item.otp.next?.value || "······");
    const operation = item.otp.operation;
    const status =
      operation && !resolved(operation)
        ? facts(operation)
        : availability === "offline"
          ? t("coreHotpCopyOffline")
          : availability === "ready"
            ? ""
            : text("waiting");
    setText(card.status, status);
    card.status.hidden = !status;
  }

  function setAvatar(node, { label, iconURL = "" }) {
    const letter = Array.from(label.trim())[0]?.toUpperCase() || "•";
    if (node.dataset.letter === letter && node.dataset.icon === iconURL) return;
    Object.assign(node.dataset, { letter, icon: iconURL });
    node.textContent = letter;
    if (!iconURL) return;
    const image = h("img", { alt: "", crossOrigin: "anonymous" });
    image.onload = () =>
      node.dataset.icon === iconURL && node.replaceChildren(image);
    image.src = iconURL;
  }

  // Zero-GPU-OOM discrete 1Hz countdown update (skips hidden tabs & unchanged seconds)
  function renderTime(force = false) {
    if (!force && document.hidden) return;
    const now = sdk.clock.now();
    for (const card of cards.values()) {
      const item = card.account;
      if (!item || item.type === "HOTP") continue;
      const until = item.otp.current?.validUntil;
      const seconds =
        typeof now === "number" && until
          ? Math.max(0, Math.ceil((until - now) / 1000))
          : null;
      if (!force && card.lastSecond === seconds) continue;
      card.lastSecond = seconds;
      setText(card.time, seconds === null ? text("waiting") : `${seconds}s`);
      const expiring = String(seconds !== null && seconds <= 5);
      if (card.lastExpiring !== expiring) {
        card.lastExpiring = expiring;
        card.node.dataset.expiring = expiring;
      }
      const share = seconds === null ? 0 : Math.min(1, seconds / item.period);
      const nextWidth = (share * 100).toFixed(2) + "%";
      if (card.lastWidth !== nextWidth) {
        card.lastWidth = nextWidth;
        card.fill.style.width = nextWidth;
      }
      if (seconds === 0) card.copyButton.disabled = true;
    }
  }

  function syncFamilyButtons(container, cache, items, activeKey, isPill) {
    const nodes = items.map((entry) => {
      const key = entry.groupId;
      let btn = cache.get(key);
      if (!btn) {
        const nameSpan = h("span.tv-family-name");
        const countSpan = h("span.tv-family-count");
        const node = button(
          isPill ? "tv-pill" : "tv-family-item",
          "service-filter",
          key,
          nameSpan,
          countSpan,
        );
        cache.set(key, (btn = { node, nameSpan, countSpan }));
      }
      const active = key === activeKey;
      setText(btn.nameSpan, entry.label);
      setText(btn.countSpan, String(entry.count));
      btn.node.classList.toggle("is-active", active);
      btn.node.setAttribute("aria-current", active ? "true" : "false");
      return btn.node;
    });
    const keepKeys = new Set(items.map((item) => item.groupId));
    for (const [key, btn] of cache)
      if (!keepKeys.has(key)) {
        keepFocus(btn.node);
        cache.delete(key);
      }
    syncChildren(container, nodes);
  }

  function renderFamilyNavigation() {
    const { view } = snapshot.library;
    const hideNav =
      !managePage.hidden || snapshot.session.state === "logged-out";
    sidebar.hidden = hideNav;
    const items = [
      {
        groupId: "",
        label: t("appearanceAllServices"),
        count: view.total,
      },
      ...view.services.map((group) => ({
        groupId: group.groupId,
        label: group.label,
        count: group.count,
      })),
    ];
    const activeKey = view.serviceFilter || "";
    setText(sideHeadingText, t("appearanceServiceNavigation"));
    setText(toolsHeadingText, t("fabTools"));
    familyNav.setAttribute("aria-label", t("appearanceServiceNavigation"));
    pillsNav.setAttribute("aria-label", t("appearanceServiceNavigation"));
    syncFamilyButtons(familyNav, sideFamilyButtons, items, activeKey, false);
    syncFamilyButtons(pillsNav, pillFamilyButtons, items, activeKey, true);
    pillsNav.hidden =
      hideNav || (view.services.length < 2 && !view.serviceFilter);

    const descriptors = new Map(
      sdk.host.listActions().map((entry) => [entry.actionId, entry]),
    );
    for (const tool of sideToolNodes) {
      const desc = descriptors.get(tool.actionId);
      setText(tool.label, t(tool.labelKey));
      tool.node.hidden = !desc;
      tool.node.disabled = !desc?.enabled;
      tool.node.title = desc && !desc.enabled ? explain(desc.reason) : "";
    }
  }

  function renderAccounts() {
    const { accounts, view } = snapshot.library;
    const animate =
      surface.dataset.otpAnimation !== "none" &&
      surface.dataset.reducedMotion !== "true" &&
      !reducedMotion?.matches;
    const ids = new Set(accounts.map((item) => item.ref.id));
    for (const [id, card] of cards)
      if (!ids.has(id)) {
        if (openMenu === card) closeMenu(false);
        keepFocus(card.node);
        cards.delete(id);
      }
    for (const item of accounts) {
      let card = cards.get(item.ref.id);
      if (!card) cards.set(item.ref.id, (card = createCard(item.ref.id)));
      if (
        openMenu === card &&
        card.account.ref.generation !== item.ref.generation
      )
        closeMenu(false);
      updateCard(card, item, animate);
    }
    const groups =
      view.mode === "grouped" && view.groups.length
        ? view.groups
        : [{ groupId: "", label: "", ids: view.resultIds }];
    const nodes = groups.map(({ groupId, label, ids: groupIds }) => {
      let section = sections.get(groupId);
      if (!section) {
        const title = h("h3.tv-group-title");
        const count = h("span.tv-group-count");
        const head = h(
          "div.tv-group-head",
          {},
          h(
            "div.tv-group-title-wrap",
            {},
            h("span.tv-group-dot", { "aria-hidden": "true" }),
            title,
          ),
          count,
        );
        const list = h("div.tv-list");
        section = {
          head,
          title,
          count,
          list,
          node: h("section.tv-group", {}, head, list),
        };
        sections.set(groupId, section);
      }
      setText(section.title, label);
      setText(section.count, String(groupIds.length));
      section.head.hidden = !label;
      syncChildren(
        section.list,
        groupIds.map((id) => cards.get(id)?.node).filter(Boolean),
      );
      return section.node;
    });
    syncChildren(groupList, nodes);
    for (const id of sections.keys())
      if (!groups.some((group) => group.groupId === id)) sections.delete(id);

    const { library, session } = snapshot;
    const filtered = Boolean(view.query || view.serviceFilter);
    const failure = t(library.errorKey || "coreConnectionFailed");
    let block = null;
    if (session.state === "logged-out")
      block = [text("signedOut"), "", actions.login];
    else if (library.state === "loading") block = [t("loadingSecrets"), ""];
    else if (library.state === "error")
      block = [t("coreReadTitle"), failure, actions.retry];
    else if (!view.found && filtered)
      block = [t("searchNoMatch"), t("searchNoMatchDesc"), actions.clear];
    else if (!view.found)
      block = [t("emptyTitle"), t("emptyDesc"), actions.add];
    empty.hidden = !block;
    groupList.hidden = found.hidden = Boolean(block);
    found.hidden ||= !filtered;
    setText(
      found,
      t("searchFoundCount", { found: view.found, total: view.total }),
    );
    setText(emptyTitle, block?.[0] || "");
    setText(emptyText, block?.[1] || "");
    emptyText.hidden = !block?.[1];
    setAction(emptyAction, block?.[2]);
    renderTime(true);
  }

  function renderStates() {
    const { library, queue, session, clock } = snapshot;
    const changes = queue.operations?.length || 0;
    const hidden = library.hidden.count;
    const failure = t(library.errorKey || "coreConnectionFailed");
    const rows = [];
    const add = (...row) => rows.push(row);
    if (sdk.identity?.mode === "preview") add("preview", text("preview"));
    if (session.state === "unconfirmed")
      add("session", text("unconfirmed"), actions.login);
    if (!snapshot.connectivity.onlineHint) add("offline", text("offline"));
    if (library.source === "local" && library.refreshState === "idle")
      add("local", text("localCopy"));
    if (library.refreshState === "error" && library.state !== "error")
      add("refresh-error", failure, actions.retry);
    if (clock.status === "local") add("clock", t("clockWarningText"));
    if (hidden) {
      add(
        "hidden",
        t("coreInvalidRecordsHidden", { count: hidden }),
        actions.hidden,
      );
    }
    if (changes) {
      const message = queue.authRequired
        ? t("offlineQueueAwaitingLogin")
        : t("offlineQueueCount", { count: changes });
      add("queue", message, actions.queue);
    }
    if (queue.unavailable)
      add("queue-error", t("offlineQueueUnavailable"), actions.queueRetry);
    if (snapshot.host.updateAvailable || snapshot.host.versionMismatch)
      add("update", text("updateReady"), actions.update);
    for (const [key, row] of stateRows)
      if (!rows.some(([shown]) => shown === key)) {
        keepFocus(row.node);
        stateRows.delete(key);
      }
    const nodes = rows.map(([key, message, action]) => {
      let row = stateRows.get(key);
      if (!row) {
        const words = h("span");
        const control = button("tv-btn", "");
        const node = h("div.tv-state", { "data-state": key }, words, control);
        stateRows.set(key, (row = { words, control, node }));
      }
      setText(row.words, message);
      setAction(row.control, action);
      return row.node;
    });
    syncChildren(states, nodes);
    states.hidden = rows.length === 0;
  }

  function renderOperations() {
    const records = (snapshot.host.operations || []).filter(
      (operation) => operation.type === "hotp" && !resolved(operation),
    );
    if (!records.length) keepFocus(operations);
    operations.hidden = records.length === 0;
    setText(operationsTitle, t("coreHotpOperationTitle"));
    const nodes = records.map((operation) => {
      const id = operation.operationId;
      let row = operationRows.get(id);
      if (!row) {
        const name = h("strong");
        const words = h("span");
        const check = button("tv-btn", "reconcile", id);
        const recover = button("tv-btn", "reload", "recovery");
        row = { name, words, check, recover };
        row.node = h("div.tv-row", {}, name, words, check, recover);
        operationRows.set(id, row);
      }
      const name = account(String(operation.accountId))?.service.label;
      setText(row.name, name || "HOTP");
      setText(row.words, facts(operation));
      setText(row.check, t("coreHotpReconcile"));
      row.check.disabled = operation.reconciliation === "running";
      setText(row.recover, t("coreHotpRecoveryReload"));
      row.recover.hidden = operation.recovery !== "reload-required";
      return row.node;
    });
    for (const id of operationRows.keys())
      if (!records.some((operation) => operation.operationId === id))
        operationRows.delete(id);
    syncChildren(operations, [operationsTitle, ...nodes]);
  }

  function renderMenu() {
    const groups = buildMenu(sdk.host.listActions(), {
      session: snapshot.session.state,
      installAvailable: snapshot.host.installAvailable,
    });
    const dark = snapshot.preferences.resolvedTheme === "dark";
    const signature = JSON.stringify([lang, dark, groups]);
    if (signature === lastMenu) return;
    lastMenu = signature;
    setText(schemeMenuEntry, t(dark ? "themeLight" : "themeDark"));
    const nodes = groups
      .filter(({ entries }) => entries.length)
      .map(({ group, entries }) => {
        let section = menuGroups.get(group);
        if (!section) {
          const title = h("h3.tv-menu-title");
          const list = h("div.tv-menu-list");
          section = {
            title,
            list,
            node: h("section.tv-menu-group", {}, title, list),
          };
          menuGroups.set(group, section);
        }
        setText(
          section.title,
          text("group" + group[0].toUpperCase() + group.slice(1)),
        );
        syncChildren(section.list, entries.map(menuEntry));
        return section.node;
      });
    const shown = new Set(
      groups.flatMap(({ entries }) => entries.map((entry) => entry.actionId)),
    );
    for (const [id, entry] of menuEntries)
      if (!shown.has(id)) {
        keepFocus(entry.node);
        menuEntries.delete(id);
      }
    syncChildren(menu, nodes);
  }

  function menuEntry(action) {
    if (action.actionId === "scheme") return schemeMenuEntry;
    let entry = menuEntries.get(action.actionId);
    if (!entry) {
      const label = h("span");
      const reason = h("small.tv-reason");
      const node = button(
        "tv-menu-entry",
        "host",
        action.actionId,
        label,
        reason,
      );
      menuEntries.set(action.actionId, (entry = { node, label, reason }));
    }
    setText(entry.label, t(labelOverrides[action.actionId] || action.labelKey));
    entry.node.disabled = !action.enabled;
    setText(entry.reason, action.enabled ? "" : explain(action.reason));
    entry.reason.hidden = action.enabled;
    return entry.node;
  }

  function renderAbout() {
    const about = snapshot.host.about;
    footer.hidden = !about;
    if (!about) return;
    setText(version, `2FA v${about.version}`);
    update.hidden = !(about.latestVersion && about.links.releases);
    if (!update.hidden) {
      update.href = about.links.releases;
      setText(
        update,
        t("versionUpdateAvailable", { version: `v${about.latestVersion}` }),
      );
    }
    const extension = sdk.host
      .listActions()
      .find((action) => action.actionId === "extension");
    for (const { key, labelKey, node } of links) {
      setText(node, t(labelKey));
      if (key === "extension") {
        node.hidden = !extension;
        node.disabled = !extension?.enabled;
        node.title =
          node.disabled && extension ? explain(extension.reason) : "";
      } else {
        node.hidden = !about.links[key];
        if (about.links[key]) node.href = about.links[key];
      }
    }
  }

  function renderDock() {
    const hideDock = snapshot.session.state === "logged-out";
    dock.hidden = hideDock;
    const descriptors = new Map(
      sdk.host.listActions().map((entry) => [entry.actionId, entry]),
    );
    for (const slot of dockSlots) {
      if (slot.center) {
        const labelText = text(managePage.hidden ? "manage" : "back");
        slot.node.title = labelText;
        slot.node.setAttribute("aria-label", labelText);
      } else {
        const labelText = t(slot.labelKey);
        setText(slot.label, labelText);
        slot.node.title = labelText;
        const desc = descriptors.get(slot.value);
        slot.node.disabled = !desc?.enabled;
      }
    }
  }

  function renderToolbar() {
    const { view } = snapshot.library;
    const flat = view.mode === "flat";
    const dark = snapshot.preferences.resolvedTheme === "dark";
    const loggedOut = snapshot.session.state === "logged-out";
    const onAccounts = managePage.hidden;

    search.placeholder = t("searchInputPlaceholder");
    search.setAttribute("aria-label", t("searchInputAriaLabel"));
    clear.setAttribute("aria-label", t("searchClearAriaLabel"));
    if (document.activeElement !== search) search.value = view.query;
    if (!view.query && document.activeElement === clear) search.focus();
    clear.hidden = !view.query;

    syncSearch();

    // Header controls visibility when logged out or on manage page
    segmented.hidden = loggedOut || !onAccounts;
    sortWrap.hidden = loggedOut || !onAccounts;
    if (sortWrap.hidden) closeSortPopover(false);

    setText(segGrouped, t("viewModeGrouped"));
    setText(segFlat, t("viewModeFlat"));
    segGrouped.classList.toggle("is-active", !flat);
    segGrouped.setAttribute("aria-pressed", String(!flat));
    segFlat.classList.toggle("is-active", flat);
    segFlat.setAttribute("aria-pressed", String(flat));
    segmented.setAttribute("aria-label", t("viewModeLabel"));

    const sortTriggerText = t("sortTriggerLabel");
    setText(sortLabel, sortTriggerText);
    sortTrigger.title = sortTriggerText;
    sortTrigger.setAttribute("aria-label", sortTriggerText);

    const schemeLabel = t(dark ? "themeLight" : "themeDark");
    schemeBtn.title = schemeLabel;
    schemeBtn.setAttribute("aria-label", schemeLabel);
    schemeIconMoon.style.display = dark ? "none" : "block";
    schemeIconSun.style.display = dark ? "block" : "none";

    const scanDesc = sdk.host
      .listActions()
      .find((entry) => entry.actionId === "scan-import");
    const scanText = t("fabScanQR");
    setText(scanLabel, scanText);
    scanPrimary.title = scanText;
    scanPrimary.setAttribute("aria-label", scanText);
    scanPrimary.hidden = loggedOut || !scanDesc;
    scanPrimary.disabled = !scanDesc?.enabled;

    // Native select fields inside sort popover
    service.label.hidden = view.services.length < 2 && !view.serviceFilter;
    const services = view.services.map((item) => [
      item.groupId,
      `${item.label} (${item.count})`,
    ]);
    services.unshift(["", t("appearanceAllServices")]);
    fillField(
      service,
      t("appearanceServiceNavigation"),
      services,
      view.serviceFilter || "",
    );
    fillField(mode, t("viewModeLabel"), translate(modes), view.mode);
    const sortTitle = t(flat ? "sortModeFlatLabel" : "sortModeLabel");
    const sortChoices = sorts.filter(([id]) => flat || !id.startsWith("name"));
    const sortValue = flat ? view.flatSort : view.groupedItemSort;
    fillField(sort, sortTitle, translate(sortChoices), sortValue);
    groupSort.label.hidden = flat;
    fillField(
      groupSort,
      t("groupSortLabel"),
      translate(groupSorts),
      view.groupSort,
    );
  }

  function render(next) {
    if (!live) return;
    if (next.epochs.session !== snapshot.epochs.session) say("");
    if (
      next.epochs.session !== snapshot.epochs.session ||
      next.host.dialogOpen
    ) {
      closeMenu(false);
      closeSortPopover(false);
    }
    snapshot = next;
    lang = next.preferences.resolvedLanguage || "en";
    surface.lang = lang;
    surface.dataset.reducedMotion = String(
      next.preferences.reducedMotion === true,
    );
    surface.dataset.otpAnimation = next.preferences.otpAnimation || "none";
    setText(accountsTitle, text("accounts"));
    setText(manageTitle, text("manage"));
    setText(manage, text(managePage.hidden ? "manage" : "back"));
    syncHostAppearance();
    renderToolbar();
    renderFamilyNavigation();
    renderAccounts();
    renderStates();
    renderOperations();
    renderMenu();
    renderDock();
    renderAbout();
  }

  function applySettings(next) {
    settings = next?.settings || {};
    surface.dataset.density =
      settings.density === "compact" ? "compact" : "comfortable";
    surface.dataset.accent = ["signal-orange", "emerald", "titanium"].includes(
      settings.accent,
    )
      ? settings.accent
      : "signal-orange";
  }

  function syncHostAppearance() {
    if (typeof sdk.host.setAppearance !== "function") return;
    const dark = snapshot.preferences.resolvedTheme === "dark";
    const tokens = hostAppearance(settings, dark);
    const serialized = JSON.stringify(tokens);
    if (serialized === lastAppearance) return;
    lastAppearance = serialized;
    sdk.host.setAppearance(tokens);
  }

  function closeMenu(restoreFocus = true) {
    if (!openMenu) return;
    const card = openMenu;
    openMenu = null;
    card.actions.hidden = true;
    card.trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus && card.trigger.isConnected) card.trigger.focus();
  }

  function toggleMenu(card) {
    if (openMenu === card) return closeMenu();
    closeMenu(false);
    closeSortPopover(false);
    openMenu = card;
    card.actions.hidden = false;
    card.trigger.setAttribute("aria-expanded", "true");
  }

  function syncSearch() {
    const hide = !managePage.hidden || snapshot.session.state === "logged-out";
    if (hide) keepFocus(searchForm);
    searchForm.hidden = hide;
  }

  function showPage(focus = false) {
    const managing = window.location.hash === route + "manage";
    const leaving = managing ? accountsPage : managePage;
    const move =
      focus || (!leaving.hidden && leaving.contains(document.activeElement));
    managePage.hidden = !managing;
    accountsPage.hidden = managing;
    syncSearch();
    renderFamilyNavigation();
    renderToolbar();
    renderDock();
    setText(manage, text(managing ? "back" : "manage"));
    if (managing) {
      closeMenu(false);
      closeSortPopover(false);
    }
    if (move && !snapshot.host.dialogOpen)
      (managing ? manageTitle : accountsTitle).focus({ preventScroll: true });
  }

  // ---- Events ----
  function onClick(event) {
    const trigger = event.target.closest?.("[data-action]");
    if (!live || !trigger || !surface.contains(trigger) || trigger.disabled)
      return;
    const { action, value } = trigger.dataset;
    const id = trigger.closest("[data-account]")?.dataset.account;
    const item = id && account(id);
    if (action !== "menu" && !trigger.closest(".tv-account-menu"))
      closeMenu(false);
    if (action !== "sort-toggle" && !trigger.closest(".tv-sort-wrap"))
      closeSortPopover(false);

    if (action === "copy" || action === "next")
      copy(id, action === "next" ? "next" : "current");
    else if (action === "menu") toggleMenu(cards.get(id));
    else if (action === "sort-toggle") toggleSortPopover();
    else if (action === "mode") sdk.view.setMode(value);
    else if (action === "service-filter")
      sdk.view.setServiceFilter(value || null);
    else if (["qr", "edit", "delete"].includes(action)) {
      if (item) host({ kind: "account-" + action, account: item.ref }, trigger);
    } else if (action === "uri" || action === "link") {
      closeMenu();
      const name = item?.service.label;
      if (action === "uri" && item)
        observe(
          sdk.accounts.copyURI(item.ref),
          t("coreCopiedUriService", { name }),
        );
      else if (item)
        observe(
          sdk.accounts.copyShareLink(item.ref),
          t("coreCopiedLinkService", { name }),
        );
    } else if (action === "host") {
      const descriptors = sdk.host.listActions();
      const known = descriptors.find((entry) => entry.actionId === value);
      host(known?.request || { kind: value }, trigger);
    } else if (action === "scheme") {
      const dark = snapshot.preferences.resolvedTheme === "dark";
      observe(sdk.preferences.set({ theme: dark ? "light" : "dark" }));
    } else if (action === "refresh") observe(sdk.accounts.refresh());
    else if (action === "reconcile")
      observe(sdk.otp.reconcile(value), "", value);
    else if (action === "reload") observe(sdk.lifecycle.requestReload(value));
    else if (action === "clear") {
      sdk.view.setQuery("");
      sdk.view.setServiceFilter(null);
      search.value = "";
      search.focus();
    } else if (action === "route") {
      window.location.hash =
        route + (managePage.hidden ? "manage" : "accounts");
      showPage(true);
    }
  }

  function onKeyDown(event) {
    if (snapshot.host.dialogOpen || event.isComposing) return;
    if (
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      !event.shiftKey &&
      String(event.key || "").toLowerCase() === "k"
    ) {
      if (!searchForm.hidden) {
        const active = document.activeElement;
        if (
          !active ||
          active === search ||
          (!active.isContentEditable &&
            !/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))
        ) {
          event.preventDefault();
          search.focus();
          search.select?.();
          return;
        }
      }
    }
    const target = event.target;
    const list = target.closest?.(".tv-account-menu");
    if (event.key === "Escape") {
      if (openMenu) {
        event.preventDefault();
        closeMenu();
      } else if (sortOpen) {
        event.preventDefault();
        closeSortPopover(true);
      }
    } else if (
      target.dataset?.action === "menu" &&
      /^Arrow(Up|Down)$/.test(event.key)
    ) {
      event.preventDefault();
      const card = cards.get(target.closest("[data-account]").dataset.account);
      if (openMenu !== card) toggleMenu(card);
      card.actions.querySelector("button")?.focus();
    } else if (list && /^(Arrow(Up|Down)|Home|End)$/.test(event.key)) {
      event.preventDefault();
      const items = [...list.querySelectorAll("button:not(:disabled)")];
      const at = items.indexOf(target);
      const to = { Home: 0, End: -1, ArrowDown: at + 1, ArrowUp: at - 1 };
      items.at(to[event.key] % items.length)?.focus();
    }
  }

  listen(surface, "click", onClick);
  listen(document, "keydown", onKeyDown);
  listen(searchForm, "submit", (event) => event.preventDefault());
  listen(search, "input", (event) => {
    if (!event.isComposing) sdk.view.setQuery(search.value);
  });
  listen(search, "compositionend", () => sdk.view.setQuery(search.value));
  listen(toolbar, "change", ({ target }) => {
    const { setting } = target.dataset;
    const flat = snapshot.library.view.mode === "flat";
    if (setting === "service") sdk.view.setServiceFilter(target.value || null);
    else if (setting === "mode") sdk.view.setMode(target.value);
    else if (setting === "groupSort")
      sdk.view.setSort({ groupSort: target.value });
    else
      sdk.view.setSort({
        [flat ? "flatSort" : "groupedItemSort"]: target.value,
      });
  });

  const outside = ({ target }) => {
    if (openMenu && !openMenu.node.contains(target)) closeMenu(false);
    if (sortOpen && !sortWrap.contains(target)) closeSortPopover(false);
  };
  listen(document, "pointerdown", outside);
  listen(document, "focusin", outside);
  listen(document, "visibilitychange", () => {
    if (live && !document.hidden) renderTime(true);
  });
  listen(window, "hashchange", () => showPage(false));

  applySettings(appearance);
  showPage(false);
  const unsubscribe = sdk.subscribe(render);
  const timer = window.setInterval(() => live && renderTime(), 250);

  function unmount() {
    if (!live) return;
    live = false;
    unsubscribe();
    events.abort();
    window.clearInterval(timer);
    window.clearTimeout(noticeTimer);
    signal?.removeEventListener("abort", unmount);
    surface.remove();
    cards.clear();
  }
  signal?.addEventListener("abort", unmount, { once: true });

  return {
    update(next) {
      if (!live) return;
      applySettings(next);
      render(snapshot);
    },
    unmount,
  };
}
