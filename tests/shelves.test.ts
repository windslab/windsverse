import assert from 'node:assert/strict';
import test from 'node:test';
import { SECTIONS, sectionOf } from '../app/gallery/shelves';

test('a book finds its shelf by the genres written with it', () => {
  for (const [genres, id] of [
    ['Buku Cerita Anak / Fiksi Anak', 'anak'],
    ['Buku Anak, Edukasi & Sains Anak, Buku Cerita Bergambar', 'anak'],
    ['Fiksi Fantasi, Fiksi Remaja, Fiksi Anak', 'fantasi'],
    ['Fiksi Islami, Romansa & Inspiratif', 'romansa'],
    ['Agama Islam, Filsafat & Teologi Islam', 'agama'],
    ['Fiksi Sejarah, Sastra Klasik, Drama, Politis & Sosial', 'sastra'],
    ['Non-fiksi, Isu Politik, Sejarah Indonesia', 'sejarah'],
    ['Non-fiksi Memoar, Romansa, Sastra Indonesia', 'biografi'],
    ['Fiksi Komedi Romantis, Fiksi Urban / Kontemporer', 'romansa'],
    ['Horor-Komedi', 'komedi'],
    ['Fiksi Kriminal', 'misteri'],
    ['Fiksi Klasik Moderen, Novela / Roman Saku', 'sastra'],
    ['fiksi', 'sastra'],
    ['', 'sastra'],
  ])
    assert.equal(SECTIONS[sectionOf(genres)].id, id, genres);
});
