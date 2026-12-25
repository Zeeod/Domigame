/** « Tour d’Alix », « Tour de Bob » */
export const tourDe = (name = '') => (/^[aeiouyàâäéèêëîïôöùûüœæ]/i.test(name) ? `Tour d’${name}` : `Tour de ${name}`);
