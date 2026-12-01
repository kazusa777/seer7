import { loadMonsterImage, monsterImageUrl } from "./skin-image.js";
import { petSkinOwnerId } from "./pet-forms.js";

export function createLookupDialogs({
    seerRelatedSkinsModal,
    updateSeerModalScrollLock,
    getTaiwanProgressSettings,
    fetchSeerSkinCatalog,
    matchesTaiwanSkinProgress,
    loadSeerSkinEntry,
    getSeerSkinImageResourceId,
    convertToTraditionalChinese,
    findSeerPetForSkinThumbnailFallback,
    skinCategoryIconUrl,
    openSeerSkinInSearch,
    seerPetInfoModal,
    loadSeerPetInfo,
    seerExternalLinkModal,
    seerPetInfoRetry,
    getCurrentPetId,
    getCurrentPetData,
    getCurrentInfoUrl,
    getTaiwanOnlyEnabled
}) {
    const seerPetInfoClose = document.getElementById("seer-pet-info-close");
    const seerRelatedSkinsClose = document.getElementById("seer-related-skins-close");
    const seerRelatedSkinsMessage = document.getElementById("seer-related-skins-message");
    const seerRelatedSkinsResults = document.getElementById("seer-related-skins-results");
    const seerExternalLinkCancel = document.getElementById("seer-external-link-cancel");
    const seerExternalLinkOpen = document.getElementById("seer-external-link-open");

    let seerPetInfoOpener = null;

    let seerPetInfoPointerStartedOnBackdrop = false;

    let seerRelatedSkinsRequestId = 0;

    let seerRelatedSkinsOpener = null;

    let seerRelatedSkinsPointerStartedOnBackdrop = false;

    let externalLinkOpener = null;

    let externalLinkPointerStartedOnBackdrop = false;

    function openSeerRelatedSkinsModal() {
            if (!getCurrentPetId()) return;
            seerRelatedSkinsOpener = document.activeElement;
            const requestId = ++seerRelatedSkinsRequestId;
            seerRelatedSkinsModal.classList.remove("is-closing");
            seerRelatedSkinsModal.hidden = false;
            seerRelatedSkinsResults.replaceChildren();
            seerRelatedSkinsMessage.textContent = "正在載入皮膚…";
            updateSeerModalScrollLock();
            seerRelatedSkinsClose.focus();
            void loadSeerRelatedSkins(petSkinOwnerId(getCurrentPetId()), requestId);
        }

    async function loadSeerRelatedSkins(petId, requestId) {
            try {
                const settings = await getTaiwanProgressSettings();
                if (requestId !== seerRelatedSkinsRequestId || seerRelatedSkinsModal.hidden) return;
                const skins = await fetchSeerSkinCatalog();
                if (requestId !== seerRelatedSkinsRequestId || seerRelatedSkinsModal.hidden) return;
                const matchingSkins = skins
                    .filter((skin) =>
                        String(skin && skin.pet && skin.pet.id) === String(petId)
                        && matchesTaiwanSkinProgress(skin, skin.pet, settings)
                    )
                    .sort((first, second) => Number(second.id) - Number(first.id));
                if (!matchingSkins.length) {
                    seerRelatedSkinsMessage.textContent = getTaiwanOnlyEnabled()
                        ? "找不到符合台服目前進度的皮膚。"
                        : "找不到這隻精靈的皮膚。";
                    return;
                }
                // The gallery needs only the matching skin records, not every pet/skin pair.
                const entries = matchingSkins.map(skin => ({ skin }));
                if (requestId !== seerRelatedSkinsRequestId || seerRelatedSkinsModal.hidden) return;
                renderSeerRelatedSkins(entries, requestId);
                seerRelatedSkinsMessage.textContent = `${entries.length} 款皮膚`;
            } catch (error) {
                if (requestId !== seerRelatedSkinsRequestId || seerRelatedSkinsModal.hidden) return;
                console.error(`Load related Seer skins for pet ${petId} error:`, error);
                seerRelatedSkinsMessage.textContent = `皮膚載入失敗：${error.message}`;
            }
        }

    function renderSeerRelatedSkins(entries, requestId) {
            seerRelatedSkinsResults.replaceChildren();
            entries.forEach(({ skin, pet }) => {
                const button = document.createElement("article");
                button.className = "seer-related-skin-item";
                const thumbnail = document.createElement("img");
                thumbnail.className = "seer-related-skin-thumbnail";
                thumbnail.alt = `${convertToTraditionalChinese(skin.name || "皮膚")}立繪`;
                thumbnail.loading = "lazy";
                thumbnail.decoding = "async";
                const isCurrent = () => requestId === seerRelatedSkinsRequestId && !seerRelatedSkinsModal.hidden;
                loadMonsterImage(thumbnail, getSeerSkinImageResourceId(skin, "body"), {
                    kind: "body", isCurrent,
                    onUnavailable: () => {
                        thumbnail.hidden = true;
                        const unavailable = document.createElement("span");
                        unavailable.className = "skin-art-unavailable";
                        unavailable.textContent = "立繪暫缺";
                        button.prepend(unavailable);
                    }
                });
                const categoryId = Number(skin && skin.category && skin.category.id);
                const categoryIcon = document.createElement("img");
                categoryIcon.className = "seer-related-skin-category-icon";
                categoryIcon.alt = "";
                categoryIcon.setAttribute("aria-hidden", "true");
                categoryIcon.loading = "lazy";
                if (Number.isSafeInteger(categoryId) && categoryId >= 0) {
                    categoryIcon.src =
                        skinCategoryIconUrl(categoryId);
                    categoryIcon.addEventListener("error", () => categoryIcon.remove(), { once: true });
                } else {
                    categoryIcon.remove();
                }
                const details = document.createElement("span");
                details.className = "seer-related-skin-details";
                const name = document.createElement("strong");
                name.className = "seer-related-skin-name";
                name.textContent = convertToTraditionalChinese(skin.name || "未命名皮膚");
                details.append(name);
                const id = document.createElement("span");
                id.className = "seer-related-skin-id";
                id.textContent = `#${skin.id}`;
                button.append(thumbnail, categoryIcon, details, id);
                seerRelatedSkinsResults.append(button);
            });
        }

    function openSeerPetInfoModal(opener = document.activeElement) {
            if (!getCurrentPetData() || !getCurrentPetId() || !seerPetInfoModal.hidden) return;
            seerPetInfoOpener = opener;
            seerPetInfoModal.classList.remove("is-closing");
            seerPetInfoModal.hidden = false;
            const content = seerPetInfoModal.querySelector(".seer-pet-info");
            if (content) content.scrollTop = 0;
            seerPetInfoModal.querySelectorAll(".atlas-pet-details, .seer-pet-info-dialog").forEach(panel => { panel.scrollTop = 0; });
            updateSeerModalScrollLock();
            seerPetInfoClose.focus({ preventScroll: true });
            void loadSeerPetInfo(getCurrentPetData());
        }

    function closeSeerPetInfoModal(restoreFocus = true) {
            if (seerPetInfoModal.hidden || seerPetInfoModal.classList.contains("is-closing")) return;
            seerPetInfoModal.classList.add("is-closing");
            window.setTimeout(() => {
                if (!seerPetInfoModal.classList.contains("is-closing")) return;
                seerPetInfoModal.hidden = true;
                seerPetInfoModal.classList.remove("is-closing");
                updateSeerModalScrollLock();
                if (restoreFocus && seerPetInfoOpener && seerPetInfoOpener.isConnected && !seerPetInfoOpener.hidden) {
                    seerPetInfoOpener.focus({ preventScroll: true });
                }
                seerPetInfoOpener = null;
            }, 180);
        }

    function closeSeerRelatedSkinsModal(restoreFocus = true) {
            if (seerRelatedSkinsModal.hidden || seerRelatedSkinsModal.classList.contains("is-closing")) return;
            seerRelatedSkinsRequestId += 1;
            seerRelatedSkinsModal.classList.add("is-closing");
            window.setTimeout(() => {
                if (!seerRelatedSkinsModal.classList.contains("is-closing")) return;
                seerRelatedSkinsModal.hidden = true;
                seerRelatedSkinsModal.classList.remove("is-closing");
                updateSeerModalScrollLock();
                if (restoreFocus && seerRelatedSkinsOpener && seerRelatedSkinsOpener.isConnected) {
                    seerRelatedSkinsOpener.focus();
                }
                seerRelatedSkinsOpener = null;
            }, 180);
        }

    function openSeerExternalLinkModal(url = getCurrentInfoUrl()) {
            if (!url) return;
            externalLinkOpener = document.activeElement;
            seerExternalLinkOpen.href = url;
            seerExternalLinkModal.classList.remove("is-closing");
            seerExternalLinkModal.hidden = false;
            updateSeerModalScrollLock();
            seerExternalLinkCancel.focus();
        }

    function closeSeerExternalLinkModal() {
            if (seerExternalLinkModal.hidden || seerExternalLinkModal.classList.contains("is-closing")) return;
            seerExternalLinkModal.classList.add("is-closing");
            window.setTimeout(() => {
                seerExternalLinkModal.hidden = true;
                seerExternalLinkModal.classList.remove("is-closing");
                updateSeerModalScrollLock();
                if (externalLinkOpener && typeof externalLinkOpener.focus === "function") {
                    externalLinkOpener.focus();
                }
                externalLinkOpener = null;
            }, 180);
        }

    seerRelatedSkinsClose.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        closeSeerRelatedSkinsModal();
    });

    seerPetInfoClose.addEventListener("click", closeSeerPetInfoModal);

    seerPetInfoRetry.addEventListener("click", () => {
                if (getCurrentPetData()) void loadSeerPetInfo(getCurrentPetData());
            });

    seerPetInfoModal.addEventListener("pointerdown", (event) => {
                seerPetInfoPointerStartedOnBackdrop = event.target === seerPetInfoModal;
            });

    seerPetInfoModal.addEventListener("click", (event) => {
                if (seerPetInfoPointerStartedOnBackdrop && event.target === seerPetInfoModal) {
                    closeSeerPetInfoModal();
                }
                seerPetInfoPointerStartedOnBackdrop = false;
            });

    seerPetInfoModal.addEventListener("keydown", (event) => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    closeSeerPetInfoModal();
                    return;
                }
                if (event.key !== "Tab") return;
                const focusable = Array.from(seerPetInfoModal.querySelectorAll("button:not([disabled]), a[href], [tabindex='0']"))
                    .filter((element) => element.getClientRects().length);
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            });

    seerRelatedSkinsModal.addEventListener("pointerdown", (event) => {
                seerRelatedSkinsPointerStartedOnBackdrop = event.target === seerRelatedSkinsModal;
            });

    seerRelatedSkinsModal.addEventListener("click", (event) => {
                if (seerRelatedSkinsPointerStartedOnBackdrop && event.target === seerRelatedSkinsModal) {
                    closeSeerRelatedSkinsModal();
                }
                seerRelatedSkinsPointerStartedOnBackdrop = false;
            });

    seerRelatedSkinsModal.addEventListener("keydown", (event) => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    closeSeerRelatedSkinsModal();
                    return;
                }
                if (event.key !== "Tab") return;
                const focusable = seerRelatedSkinsModal.querySelectorAll("button:not([disabled]):not([hidden])");
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            });

    seerExternalLinkCancel.addEventListener("click", closeSeerExternalLinkModal);

    seerExternalLinkOpen.addEventListener("click", closeSeerExternalLinkModal);

    seerExternalLinkModal.addEventListener("pointerdown", (event) => {
                externalLinkPointerStartedOnBackdrop = event.target === seerExternalLinkModal;
            });

    seerExternalLinkModal.addEventListener("click", (event) => {
                if (externalLinkPointerStartedOnBackdrop && event.target === seerExternalLinkModal) {
                    closeSeerExternalLinkModal();
                }
                externalLinkPointerStartedOnBackdrop = false;
            });

    seerExternalLinkModal.addEventListener("keydown", (event) => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    closeSeerExternalLinkModal();
                    return;
                }
                if (event.key !== "Tab") return;
                const focusable = seerExternalLinkModal.querySelectorAll("button:not([disabled]), a[href]");
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            });
    return { openSeerRelatedSkinsModal, loadSeerRelatedSkins, renderSeerRelatedSkins, openSeerPetInfoModal, closeSeerPetInfoModal, closeSeerRelatedSkinsModal, openSeerExternalLinkModal, closeSeerExternalLinkModal };
}
