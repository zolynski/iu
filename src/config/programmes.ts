export interface StudyModelPage {
  /** File stem under sources/<programme>/pages/. */
  key: string;
  label: string;
  url: string;
}

export interface Programme {
  id: string;
  /** Prefix of every fact ID of this programme. */
  prefix: string;
  name: string;
  /** The Fernstudium 180-ECTS page: primary source for facts, curriculum and fees. */
  primary: StudyModelPage;
  /** Other study models, shown under the Studienmodell key fact. */
  otherModels: StudyModelPage[];
}

const iu = "https://www.iu.de/bachelor";

export const programmes: Programme[] = [
  {
    id: "soziale-arbeit",
    prefix: "sa",
    name: "Soziale Arbeit",
    primary: { key: "fernstudium", label: "Fernstudium", url: `${iu}/soziale-arbeit/fernstudium/` },
    otherModels: [
      { key: "duales-studium", label: "Duales Studium", url: `${iu}/soziale-arbeit/duales-studium/ds/` },
      { key: "duales-mystudium", label: "Duales myStudium", url: `${iu}/soziale-arbeit/duales-studium/dms/` },
    ],
  },
  {
    id: "psychologie",
    prefix: "psy",
    name: "Psychologie",
    primary: { key: "fernstudium", label: "Fernstudium", url: `${iu}/psychologie/fernstudium/180-ects-de/` },
    otherModels: [],
  },
  {
    id: "betriebswirtschaftslehre",
    prefix: "bwl",
    name: "Betriebswirtschaftslehre",
    primary: { key: "fernstudium", label: "Fernstudium", url: `${iu}/betriebswirtschaftslehre/fernstudium/180-ects-de/` },
    otherModels: [
      { key: "duales-studium", label: "Duales Studium", url: `${iu}/betriebswirtschaftslehre/duales-studium/ds/` },
      { key: "duales-mystudium", label: "Duales myStudium", url: `${iu}/betriebswirtschaftslehre/duales-studium/dms/` },
    ],
  },
  {
    id: "gesundheitsmanagement",
    prefix: "gm",
    name: "Gesundheitsmanagement",
    primary: { key: "fernstudium", label: "Fernstudium", url: `${iu}/gesundheitsmanagement/fernstudium/` },
    otherModels: [
      { key: "duales-studium", label: "Duales Studium", url: `${iu}/gesundheitsmanagement/duales-studium/ds/` },
      { key: "duales-virtuell", label: "Duales Studium virtuell", url: `${iu}/gesundheitsmanagement/duales-studium/virtuell/` },
      { key: "duales-mystudium", label: "Duales myStudium", url: `${iu}/gesundheitsmanagement/duales-studium/dms/` },
    ],
  },
  {
    id: "wirtschaftspsychologie",
    prefix: "wipsy",
    name: "Wirtschaftspsychologie",
    primary: { key: "fernstudium", label: "Fernstudium", url: `${iu}/wirtschaftspsychologie/fernstudium/180-ects-de/` },
    otherModels: [
      { key: "duales-mystudium", label: "Duales myStudium", url: `${iu}/wirtschaftspsychologie/duales-studium/dms/` },
    ],
  },
];

export function getProgramme(id: string): Programme {
  const p = programmes.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown programme "${id}". Known: ${programmes.map((x) => x.id).join(", ")}`);
  return p;
}

export function selectProgrammes(id: string | undefined): Programme[] {
  return id ? [getProgramme(id)] : programmes;
}
