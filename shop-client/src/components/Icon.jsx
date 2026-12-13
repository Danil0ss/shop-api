const paths = {
  bolt: 'M13 2 4 14h7l-1 8 10-12h-7l1-8Z',
  star: 'm12 3 2.8 5.7 6.3.9-4.55 4.43 1.07 6.25L12 17.33l-5.62 2.95 1.07-6.25L2.9 9.6l6.3-.9L12 3Z',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1 7.8 7.7 7.8-7.7 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z',
  bag: 'M5 8h14l2 13H3L5 8Zm4 1V6a3 3 0 0 1 6 0v3',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  external: 'M6 18 18 6M8 6h10v10',
  chevron: 'm6 9 6 6 6-6',
  search: 'm21 21-4-4m2-6a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  chat: 'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.7-3.1A8.5 8.5 0 1 1 21 11.5ZM8 12h.1m3.9 0h.1m3.9 0h.1',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'm6 6 12 12M18 6 6 18',
  box: 'm12 3 9 5v8l-9 5-9-5V8l9-5Zm0 10 9-5m-9 5L3 8m9 5v8',
  check: 'm5 12 4 4L19 6',
  trash: 'M4 7h16m-14 0 1 14h10l1-14m-8 3v7m4-7v7M9 7V3h6v4',
  sort: 'M10 5h10M10 12h7m-7 7h4M5 5v14m-3-3 3 3 3-3'
};

export default function Icon({ name, size = 20 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
