import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { loadOgFontsForText } from '../../lib/og-fonts';
import { siteDateParts, pad2 } from '../../lib/date';

export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getCollection('posts', ({ data }) => !data.draft);
  return posts.map((post) => ({
    params: { id: post.id },
    props: { post },
  }));
};

export const GET: APIRoute = async ({ props }) => {
  const { post } = props as { post: CollectionEntry<'posts'> };
  const { title, subtitle, summary, category, series, date, tags, readingTime } = post.data;

  const dp = siteDateParts(date);
  const dateText = `${dp.year} · ${pad2(dp.month)} · ${pad2(dp.day)}`;
  const readText = readingTime.replace('min', '分钟阅读');
  const badgeText = series ? `${category} · ${series}` : category;
  const tagText = tags.slice(0, 3).join('  ·  ');
  const shortSummary = summary.length > 62 ? `${summary.slice(0, 62)}…` : summary;
  const titleFontSize = title.length > 22 ? 46 : 56;

  const fullText = [
    'Lumidouce',
    '柔灯手记',
    'lumidouce.net',
    title,
    subtitle,
    shortSummary,
    badgeText,
    dateText,
    readText,
    tagText,
  ].join(' ');

  const { fonts, cnBoldFamily, cnRegularFamily } = loadOgFontsForText(fullText);

  // Pure Satori element tree (rose-pink × periwinkle × champagne-gold matte editorial card)
  const tree = {
    type: 'div',
    props: {
      style: {
        width: '1200px',
        height: '630px',
        display: 'flex',
        boxSizing: 'border-box',
        backgroundColor: '#fcf9fb',
        backgroundImage:
          'radial-gradient(circle at 82% 24%, rgba(240, 118, 172, 0.24) 0%, rgba(240, 118, 172, 0) 56%), radial-gradient(circle at 18% 82%, rgba(154, 166, 246, 0.18) 0%, rgba(154, 166, 246, 0) 54%), radial-gradient(circle at 86% 86%, rgba(248, 224, 176, 0.24) 0%, rgba(248, 224, 176, 0) 48%)',
        padding: '34px',
        fontFamily: cnRegularFamily,
        color: '#241b29',
      },
      children: [
        {
          type: 'div',
          props: {
            style: {
              width: '100%',
              height: '100%',
              display: 'flex',
              boxSizing: 'border-box',
              flexDirection: 'column',
              justifyContent: 'space-between',
              border: '1.5px solid rgba(96, 58, 88, 0.14)',
              borderRadius: '22px',
              backgroundColor: 'rgba(255, 255, 255, 0.68)',
              padding: '42px 54px',
            },
            children: [
              // Top Brand & Category Bar
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          display: 'flex',
                          alignItems: 'center',
                        },
                        children: [
                          {
                            type: 'svg',
                            props: {
                              width: '18',
                              height: '18',
                              viewBox: '0 0 24 24',
                              style: { marginRight: '10px' },
                              children: {
                                type: 'path',
                                props: {
                                  d: 'M12 1 L14.5 9.5 L23 12 L14.5 14.5 L12 23 L9.5 14.5 L1 12 L9.5 9.5 Z',
                                  fill: '#d4ae64',
                                },
                              },
                            },
                          },
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontFamily: 'Italiana',
                                fontSize: '32px',
                                color: '#241b29',
                                letterSpacing: '0.02em',
                              },
                              children: 'Lumi',
                            },
                          },
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontFamily: 'Instrument Serif',
                                fontStyle: 'italic',
                                fontSize: '36px',
                                color: '#d84f89',
                                marginLeft: '1px',
                              },
                              children: 'douce',
                            },
                          },
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontFamily: cnRegularFamily,
                                fontSize: '18px',
                                color: '#8a7b92',
                                marginLeft: '14px',
                              },
                              children: '·  柔灯手记',
                            },
                          },
                        ],
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          display: 'flex',
                          alignItems: 'center',
                          padding: '7px 20px',
                          borderRadius: '999px',
                          backgroundColor: 'rgba(216, 79, 137, 0.09)',
                          border: '1px solid rgba(216, 79, 137, 0.22)',
                          fontFamily: cnRegularFamily,
                          fontSize: '17px',
                          color: '#d84f89',
                        },
                        children: badgeText,
                      },
                    },
                  ],
                },
              },

              // Middle Main Article Typography
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                  },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontFamily: 'Instrument Serif',
                          fontStyle: 'italic',
                          fontSize: '28px',
                          color: '#8a7b92',
                        },
                        children: subtitle,
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontFamily: cnBoldFamily,
                          fontWeight: 700,
                          fontSize: `${titleFontSize}px`,
                          lineHeight: 1.25,
                          color: '#241b29',
                        },
                        children: title,
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontFamily: cnRegularFamily,
                          fontWeight: 400,
                          fontSize: '22px',
                          lineHeight: 1.62,
                          color: '#5a4d63',
                          marginTop: '4px',
                        },
                        children: shortSummary,
                      },
                    },
                  ],
                },
              },

              // Bottom Colophon Strip
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderTop: '1px solid rgba(212, 174, 100, 0.45)',
                    paddingTop: '18px',
                  },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          display: 'flex',
                          alignItems: 'center',
                          gap: '16px',
                          fontFamily: cnRegularFamily,
                          fontSize: '18px',
                          color: '#8a7b92',
                        },
                        children: [
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontFamily: 'Instrument Serif',
                                fontStyle: 'italic',
                                fontSize: '24px',
                                color: '#4e4256',
                              },
                              children: 'lumidouce.net',
                            },
                          },
                          {
                            type: 'span',
                            props: {
                              style: { color: '#d4ae64' },
                              children: '·',
                            },
                          },
                          {
                            type: 'span',
                            props: {
                              children: `${dateText}  ·  ${readText}`,
                            },
                          },
                        ],
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontFamily: cnRegularFamily,
                          fontSize: '17px',
                          color: '#8a7b92',
                        },
                        children: tagText,
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      ],
    },
  };

  const svg = await satori(tree as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts,
  });

  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
  })
    .render()
    .asPng();

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
