/** One picture, film or painting in the Memoirs room of the gallery. */
export type MemoirType = 'photo' | 'video' | 'painting';
export type Memoir = {
  id: string;
  type: MemoirType;
  title: string;
  src: string;
  /** A small 4:3 cut-out for the televisions on the wall. */
  thumb: string;
};
export const MEMOIR_TITLE = 80;
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
