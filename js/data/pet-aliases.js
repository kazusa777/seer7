// User-provided aliases, shared by the atlas and future AI lookup tools.
// An alias identifies a pet; it does not select its awakened battle configuration.
export const PET_ALIASES = [
    { id: 3613, name: "芳馨·茉蕊兒", aliases: ["草王", "覺醒草王"] },
    { id: 4125, name: "洪荒·列奧尼達", aliases: ["古王", "覺醒古王"] },
    { id: 3322, name: "茉蕊兒", aliases: ["小草王"] },
    { id: 4950, name: "帝皇之戎", aliases: ["表哥"] },
    { id: 3512, name: "帝皇之御", aliases: ["表姊", "表"] },
    { id: 4942, name: "極度冰凌·阿克希亞", aliases: ["阿克", "阿克希亞"] },
    { id: 3577, name: "光之懲戒·英卡洛斯", aliases: ["光螳螂"] },
    { id: 3586, name: "戰之狂熱·英卡洛斯", aliases: ["戰螳螂", "戰刀"] },
    { id: 3739, name: "瑪洛迪斯", aliases: ["馬頭"] },
    { id: 2987, name: "重生之翼", aliases: ["重生"] },
    { id: 4697, name: "華光之翼·杰洛恩", aliases: ["光天使"] },
    { id: 3711, name: "聖光莫妮卡", aliases: ["聖莫"] },
    { id: 4800, name: "無極聖武", aliases: ["無機", "聖武"] }
];

const byId = new Map(PET_ALIASES.map(entry => [entry.id, entry.aliases]));
// Includes simplified spellings for the local adapter, which has no OpenCC dependency.
const normalizeAlias = value => String(value || "").normalize("NFKC").trim().toLowerCase()
    .replaceAll("觉", "覺").replaceAll("战", "戰").replaceAll("马", "馬").replaceAll("头", "頭").replaceAll("亚", "亞")
    .replaceAll("圣", "聖").replaceAll("无", "無").replaceAll("机", "機");

export function petAliases(id) {
    return byId.get(Number(id)) || [];
}

export function matchesPetAlias(id, query) {
    const text = normalizeAlias(query);
    return Boolean(text) && petAliases(id).some(alias => normalizeAlias(alias).includes(text));
}
