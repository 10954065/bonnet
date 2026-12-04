import { logoDataUri } from "@/lib/brand/logo";

/**
 * The app icon for `ImageResponse`: the logo mark on a square night-coloured
 * tile (the phone rounds the corners). `inset` shrinks the mark for maskable
 * icons, whose outer edge may be cropped by the launcher.
 */
export function IconArt({ inset = 0, size }: { inset?: number; size: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- rendered to PNG by ImageResponse, not in a page
    <img src={logoDataUri({ variant: "tile", rounded: false, inset })} width={size} height={size} alt="" />
  );
}
