import type { CafeCategory, NeighborhoodPreset } from '../types/cafe';

export const EDITORIAL_PHOTOS = {
  sunlit: '/src/assets/images/cafe_workspace_sunlit_1797611419076.jpg',
  library: '/src/assets/images/cafe_quiet_library_1797611417865.jpg',
  patio: '/src/assets/images/cafe_courtyard_patio_1797611419810.jpg',
  roastery: '/src/assets/images/cafe_roastery_bar_1797611418877.jpg',
} as const;

export type EditorialPhotoKey = keyof typeof EDITORIAL_PHOTOS;

export const EDITORIAL_PHOTO_OPTIONS: Array<{
  key: EditorialPhotoKey;
  label: string;
  src: string;
}> = [
  { key: 'sunlit', label: 'Communal oak table', src: EDITORIAL_PHOTOS.sunlit },
  { key: 'library', label: 'Quiet study nook', src: EDITORIAL_PHOTOS.library },
  { key: 'patio', label: 'Courtyard patio', src: EDITORIAL_PHOTOS.patio },
  { key: 'roastery', label: 'Roastery bar', src: EDITORIAL_PHOTOS.roastery },
];

export const CATEGORY_META: Record<
  CafeCategory,
  {
    label: string;
    shortLabel: string;
    color: string;
    borderColor: string;
    description: string;
    fallbackImage: string;
  }
> = {
  quiet_study: {
    label: 'Quiet Study',
    shortLabel: 'Quiet',
    color: '#1B4332',
    borderColor: '#0F2A1E',
    description: 'Calm acoustics for deep focus and writing',
    fallbackImage: EDITORIAL_PHOTOS.library,
  },
  fast_wifi: {
    label: 'Fast Wi-Fi',
    shortLabel: 'Wi-Fi',
    color: '#1D4E89',
    borderColor: '#12325A',
    description: 'Reliable fiber speeds and table space for calls',
    fallbackImage: EDITORIAL_PHOTOS.sunlit,
  },
  roastery: {
    label: 'Roastery',
    shortLabel: 'Roaster',
    color: '#7C3A1D',
    borderColor: '#4E220F',
    description: 'Craft espresso bars and specialty pour-overs',
    fallbackImage: EDITORIAL_PHOTOS.roastery,
  },
  patio: {
    label: 'Patio',
    shortLabel: 'Patio',
    color: '#3D6B4F',
    borderColor: '#254331',
    description: 'Shaded outdoor seating and open-air tables',
    fallbackImage: EDITORIAL_PHOTOS.patio,
  },
};

export const NEIGHBORHOOD_PRESETS: NeighborhoodPreset[] = [
  {
    id: 'hayes-valley',
    label: 'Hayes Valley',
    city: 'San Francisco',
    center: { lat: 37.7765, lng: -122.4242 },
    zoom: 15,
  },
  {
    id: 'mission',
    label: 'Mission District',
    city: 'San Francisco',
    center: { lat: 37.7599, lng: -122.4194 },
    zoom: 15,
  },
  {
    id: 'west-village',
    label: 'West Village',
    city: 'New York',
    center: { lat: 40.7336, lng: -74.0027 },
    zoom: 15,
  },
  {
    id: 'shoreditch',
    label: 'Shoreditch',
    city: 'London',
    center: { lat: 51.5245, lng: -0.0785 },
    zoom: 15,
  },
];

export const NOISE_LABELS = {
  quiet: 'Quiet',
  moderate: 'Moderate',
  lively: 'Lively',
} as const;

export const SEATING_LABELS = {
  plenty: 'Open seats',
  limited: 'Limited seats',
  full: 'Full',
} as const;

export const CROWD_LABELS = {
  calm: 'Calm',
  busy: 'Busy',
  packed: 'Packed',
} as const;

export const OUTLET_LABELS = {
  plenty: 'Many outlets',
  some: 'Some outlets',
  scarce: 'Few outlets',
} as const;
