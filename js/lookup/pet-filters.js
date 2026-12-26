export function hasPetTypeFilter({ category, typeId }) {
    return typeId !== null || category !== "all";
}

export function matchesPetTypeFilter(pet, { category, typeId }, combinations) {
    const petTypeId = Number(pet?.type?.id ?? pet?.typeId);
    if (category instanceof Set) return category.has(petTypeId);
    if (typeId !== null) return petTypeId === typeId;
    if (category === "all") return true;
    const combination = combinations.find(type => type.id === petTypeId);
    return Boolean(combination) && combination.isDouble === (category === "double");
}

export function matchesPetSearchQuery(pet, query, normalize) {
    const text = normalize(String(query || "")).trim().toLowerCase();
    return !text || (/^\d+$/.test(text) && String(pet.id) === text)
        || normalize(String(pet.name || "")).toLowerCase().includes(text)
        || (pet.searchAliases || []).some(alias => normalize(alias).toLowerCase().includes(text));
}

export function sortPetResults(pets, order) {
    return pets.slice().sort((a, b) => order === "id-asc" ? a.id - b.id : b.id - a.id);
}
