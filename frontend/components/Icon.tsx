const paths = {
  search: 'M20.5 20.5 16 16 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Z',
  people: 'M15 20v-1a6 6 0 0 0-12 0v1 M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4.5a3.5 3.5 0 0 1 0 6.5 M18 14a5 5 0 0 1 3 5v1',
  trophy: 'M7 3h10v6a5 5 0 1 1-10 0V3ZM7 5H3v2a5 5 0 0 0 5 5M17 5h4v2a5 5 0 0 1-5 5M12 14v6M7 21h10',
  stats: 'M4 20V10h4v10H4Zm6 0V4h4v16h-4Zm6 0v-7h4v7h-4Z',
  account: 'M5 20a7 7 0 0 1 14 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  clock: 'M3 12a9 9 0 1 1 9 9 9 9 0 0 1-9-9Zm9-5v5l3.5 2',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  wallet: 'M20 9V7H5a2 2 0 0 1-.4-4L16 2v5M3 5v13a2 2 0 0 0 2 2h15v-4M21 11h-5a2.5 2.5 0 0 0 0 5h5Z',
  down: 'm6 9 6 6 6-6',
  close: 'M6 6l12 12M6 18 18 6',
  settings: 'M3 7h9m5 0h4m-6-3v6M3 17h4m5 0h9M9 14v6',
  back: 'm15 18-6-6 6-6',
  plus: 'M5 12h14M12 5v14',
  switch: 'M3 8h17l-4-4M21 16H4l4 4',
  image: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 16l5-5 4 4 3-3 6 6M16 8a1 1 0 1 0 0 2 1 1 0 1 0 0-2Z',
  video: 'M5 6h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM16 10l5-3v10l-5-3',
  play: 'M8 5v14l11-7L8 5Z',
  enter: 'M20 5v8H4m5-5-5 5 5 5',
};

export type IconName = keyof typeof paths;

export default function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
