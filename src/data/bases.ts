/** Test locations. The altitude group is worked out from the elevation and the installed standards. */
export interface Base {
  id: string;
  name: string;
  short: string;
  place: string;
  feet: number;
  lat: number;
  lon: number;
}

export const BASES: Base[] = [
  { id: 'peterson-sfb', name: 'Peterson Space Force Base', short: 'Peterson SFB', place: 'Colorado', feet: 6160, lat: 38.8, lon: -104.7 },
  { id: 'schriever-sfb', name: 'Schriever Space Force Base', short: 'Schriever SFB', place: 'Colorado', feet: 6260, lat: 38.8, lon: -104.5 },
  { id: 'cheyenne-mtn-sfs', name: 'Cheyenne Mountain Space Force Station', short: 'Cheyenne Mountain SFS', place: 'Colorado', feet: 6780, lat: 38.7, lon: -104.8 },
  { id: 'buckley-sfb', name: 'Buckley Space Force Base', short: 'Buckley SFB', place: 'Colorado', feet: 5662, lat: 39.7, lon: -104.8 },
  { id: 'usafa', name: 'United States Air Force Academy', short: 'USAFA', place: 'Colorado', feet: 7258, lat: 39, lon: -104.9 },
  { id: 'fe-warren-afb', name: 'F.E. Warren Air Force Base', short: 'F.E. Warren AFB', place: 'Wyoming', feet: 6155, lat: 41.1, lon: -104.9 },
  { id: 'kirtland-afb', name: 'Kirtland Air Force Base', short: 'Kirtland AFB', place: 'New Mexico', feet: 5352, lat: 35, lon: -106.6 },
  { id: 'vandenberg-sfb', name: 'Vandenberg Space Force Base', short: 'Vandenberg SFB', place: 'California', feet: 367, lat: 34.7, lon: -120.6 },
  { id: 'los-angeles-afb', name: 'Los Angeles Air Force Base', short: 'Los Angeles AFB', place: 'California', feet: 105, lat: 33.9, lon: -118.4 },
  { id: 'patrick-sfb', name: 'Patrick Space Force Base', short: 'Patrick SFB', place: 'Florida', feet: 10, lat: 28.2, lon: -80.6 },
  { id: 'cape-canaveral-sfs', name: 'Cape Canaveral Space Force Station', short: 'Cape Canaveral SFS', place: 'Florida', feet: 15, lat: 28.5, lon: -80.6 },
  { id: 'cavalier-sfs', name: 'Cavalier Space Force Station', short: 'Cavalier SFS', place: 'North Dakota', feet: 1105, lat: 48.7, lon: -97.9 },
  { id: 'clear-sfs', name: 'Clear Space Force Station', short: 'Clear SFS', place: 'Alaska', feet: 551, lat: 64.3, lon: -149.2 },
  { id: 'cape-cod-sfs', name: 'Cape Cod Space Force Station', short: 'Cape Cod SFS', place: 'Massachusetts', feet: 230, lat: 41.8, lon: -70.5 },
  { id: 'new-boston-sfs', name: 'New Boston Space Force Station', short: 'New Boston SFS', place: 'New Hampshire', feet: 780, lat: 42.9, lon: -71.6 },
  { id: 'pentagon-ncr', name: 'Pentagon and National Capital Region', short: 'Pentagon', place: 'Virginia and D.C.', feet: 43, lat: 38.9, lon: -77.1 },
  { id: 'pituffik-sb', name: 'Pituffik Space Base', short: 'Pituffik SB', place: 'Greenland', feet: 251, lat: 76.5, lon: -68.7 },
];
