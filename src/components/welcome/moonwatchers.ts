type Sprite = { x: number; width: number; rows: string[]; colors: Record<string, string> };

const viewers: Sprite[] = [
  {
    x: 142,
    width: 23,
    colors: { o: '#252031', e: '#ad563d', h: '#e78e5a', c: '#fff0c1', j: '#576e66', l: '#a1b39a', b: '#393148' },
    rows: [
      '.........o.......o.....',
      '.........oo.....oo.....',
      '.........oeo...oeo.....',
      '.........ohho.ohho.....',
      '.........oheooehho.....',
      '.........ohhhhhheo.....',
      '........ohhhhhheeeo....',
      '........ohhhhheeeeo....',
      '.........ohheeeeeo.....',
      '..........occccco......',
      '.........oljjjjjlo.....',
      '........oljjjjjjjjo....',
      '..oo....ojjjjjjjjjo....',
      '.ocoo...ojjljjjjjjo....',
      '.occho..ojjljjjjjjo....',
      '..ochhoo.ojjjjjjjo.....',
      '..ohhheooojjjjjjjo.....',
      '...ohhheeo.ojjjjo......',
      '....ooeeeooobobbo......',
      '......oooo.obobbo......',
      '...........obobbo......',
      '...........obobbo......',
      '..........oob.oboo.....',
      '..........ooo.oooo.....',
    ],
  },
  {
    x: 170,
    width: 17,
    colors: { o: '#241f32', e: '#98839d', h: '#d1b8bb', c: '#d6bd73', j: '#426881', l: '#84bed0', b: '#34324b' },
    rows: [
      '....oo.....oo....',
      '...oheo...oheo...',
      '...oheo...oheo...',
      '...oheo...oheo...',
      '...oheo...oheo...',
      '...oheoo.ooheo...',
      '....oheooheeo....',
      '....ohhhhhheo....',
      '...ohhhhhheeeo...',
      '...ohhhhheeeeo...',
      '....ohheeeeeo....',
      '.....occccco.....',
      '....oljjjjjlo....',
      '...oljjjjjjjlo...',
      '...ojjljjjjjjo...',
      '...ojjljjjjjjo...',
      '....ojjjjjjjo....',
      '....ojjjjjjjo....',
      '.....obobbo......',
      '.....obobbo......',
      '.....obobbo......',
      '....oob.oboo.....',
      '....ooo.oooo.....',
    ],
  },
  {
    x: 196,
    width: 21,
    colors: { o: '#222032', e: '#785b68', h: '#bc9084', c: '#f0c27e', j: '#876064', l: '#d38880', b: '#42364d' },
    rows: [
      '....ooo.......ooo....',
      '...oheoo.....ooeho...',
      '...ohehoo...ooeheo...',
      '....ohhhhhhhhhheo....',
      '....ohhhhhhhhhheo....',
      '...ohhhhhhhhhheeeo...',
      '...ohhhhhhhhheeeeo...',
      '...ohhhhhhhheeeeeo...',
      '....ohhhhheeeeeeo....',
      '.....occccccccco.....',
      '....oljjjjjjjjjlo....',
      '...oljjjjjjjjjjjlo...',
      '...ojjjjjjjjjjjjjo...',
      '...ojjjjjljjjjjjjo...',
      '...ojjjjjljjjjjjjo...',
      '....ojjjjjjjjjjjo....',
      '....ojjjjjjjjjjjo....',
      '.....obbbbobbbo......',
      '.....obbbbobbbo......',
      '.....obbbbobbbo......',
      '....oobbb.obbboo.....',
      '....ooooo.oooooo.....',
    ],
  },
  {
    x: 226,
    width: 21,
    colors: { o: '#201e32', e: '#5d607f', h: '#9097b6', c: '#dd916b', j: '#60647d', l: '#a5adbd', b: '#353349' },
    rows: [
      '...o.........o.......',
      '...oo.......oo.......',
      '...oho.....oho.......',
      '...ohho...ohho.......',
      '...ohhhoooehho.......',
      '...ohhhhhhheeo.......',
      '...ohhhhhheeeo.......',
      '...ohhhhheeeeo.......',
      '....ohheeeeeo........',
      '.....occcco..........',
      '....oljjjjjlo........',
      '...oljjjjjjjlo.......',
      '...ojjjjjjjjjo.......',
      '...ojjljjjjjjo...oo..',
      '...ojjljjjjjjo..oheo.',
      '....ojjjjjjjo...oheo.',
      '....ojjjjjjjo..oheo..',
      '.....obobbo...oheo...',
      '.....obobbo.ooheo....',
      '.....oboobooheeo.....',
      '....oob.obooooo......',
      '....ooo.oooo.........',
    ],
  },
];

export function paintMoonwatchers(layer: CanvasRenderingContext2D) {
  const ground = 189;
  const stone = [
    [137, 190, 110, 2], [132, 192, 123, 3], [128, 195, 132, 4],
    [137, 199, 114, 4], [149, 203, 92, 3],
  ];
  layer.fillStyle = '#202036';
  for (const [x, y, width, height] of stone) layer.fillRect(x, y, width, height);
  layer.fillStyle = '#454055';
  layer.fillRect(139, 190, 106, 1);
  layer.fillRect(132, 193, 17, 1);
  layer.fillRect(239, 194, 16, 1);
  layer.fillStyle = '#2e293d';
  layer.fillRect(154, 201, 29, 2);
  layer.fillRect(196, 203, 31, 1);

  for (const viewer of viewers) {
    layer.fillStyle = '#161626';
    layer.fillRect(viewer.x + 3, ground + 1, viewer.width - 3, 2);
    const top = ground - viewer.rows.length + 1;
    viewer.rows.forEach((row, y) => {
      [...row].forEach((pixel, x) => {
        const color = viewer.colors[pixel];
        if (!color) return;
        layer.fillStyle = color;
        layer.fillRect(viewer.x + x, top + y, 1, 1);
      });
    });
  }
}
