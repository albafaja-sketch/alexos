/* « pas cuisinée » pour un repas, « pas fait » pour le reste.
   Le format ne donne pas le genre du plat : il est déduit du premier mot, avec « pas cuisiné » par défaut. */
const FEMININS = new Set(("soupe salade tarte tartelette quiche omelette pizza purée ratatouille sauce crème crêpe galette pâte lasagne tagliatelle nouille "
  + "lentille courgette aubergine tomate carotte pomme courge patate poêlée fricassée blanquette tourte raclette fondue paella potée choucroute moussaka "
  + "viande volaille dinde escalope côtelette saucisse boulette brochette crevette moule semoule polenta frite papillote cuisse dorade truite").split(" "));
const SINGULIERS = new Set(["couscous", "houmous", "ananas"]);
const AUTRES = new Set(["course", "liste", "menu", "stock", "vaisselle", "inventaire", "commande"]);

export function nonFait(e) {
  const mot = (e.titre.toLowerCase().match(/^[\p{L}-]+/u) || [""])[0], pluriel = /[sx]$/.test(mot) && !SINGULIERS.has(mot), racine = pluriel ? mot.slice(0, -1) : mot;
  /* Un titre à l'infinitif, ou une tâche de cuisine qui n'est pas un plat, reste « pas fait ». */
  const verbe = /(er|ir)$|^(re)?(cuire|faire|prendre|mettre|vendre|suivre)$/.test(mot);
  if (e.domaine !== "cuisine" || !mot || verbe || AUTRES.has(racine)) return "pas fait";
  return "pas cuisiné" + (FEMININS.has(racine) ? "e" : "") + (pluriel ? "s" : "");
}
