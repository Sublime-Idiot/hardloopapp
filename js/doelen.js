// De plantypes uit SPEC hoofdstuk 2.
export const DOELEN = [
  { id: 'str', naam: 'Beginnen met hardlopen', kort: 'Start to Run', afstandKm: null },
  { id: '5k', naam: '5 km', kort: '5 km', afstandKm: 5 },
  { id: '10k', naam: '10 km', kort: '10 km', afstandKm: 10 },
  { id: 'halve', naam: 'Halve marathon', kort: 'Halve marathon', afstandKm: 21.0975 },
  { id: 'marathon', naam: 'Marathon', kort: 'Marathon', afstandKm: 42.195 },
  { id: 'eigen', naam: 'Eigen afstand', kort: 'Eigen afstand', afstandKm: null },
];

export const MAX_EIGEN_KM = 60;

// Afstanden om een recente prestatie te kiezen
export const PRESTATIE_AFSTANDEN = [
  { id: '5k', naam: '5 km', afstandKm: 5 },
  { id: '10k', naam: '10 km', afstandKm: 10 },
  { id: 'halve', naam: 'Halve marathon', afstandKm: 21.0975 },
  { id: 'marathon', naam: 'Marathon', afstandKm: 42.195 },
  { id: 'anders', naam: 'Andere afstand', afstandKm: null },
];

export function doelInfo(profiel) {
  const basis = DOELEN.find((d) => d.id === profiel?.doel?.type);
  if (!basis) return null;
  const afstandKm = basis.id === 'eigen' ? profiel.doel.afstandKm : basis.afstandKm;
  const naam = basis.id === 'eigen' ? `${String(afstandKm).replace('.', ',')} km` : basis.kort;
  return { ...basis, afstandKm, naam };
}
