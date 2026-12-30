# Measurements and where they came from

Looked up in December 2026. Downloads go into a temporary folder, never into the repo.

| Part | Source | In the code |
| --- | --- | --- |
| Strat-style body, pickguard, headstock, all positions | Fender's straight product photos of a Player Stratocaster, [front](https://www.fmicassets.com/Damroot/ZoomJpg/10001/0144502500_gtr_frt_001_rr.jpg) and [back](https://www.fmicassets.com/Damroot/ZoomJpg/10001/0144502500_gtr_back_001_rl.jpg) | shapes.js, `SPOTS` and `SCREWS` in layout.js, surface.js |
| Tele-style body, pickguard, headstock, all positions | The same for a Player Telecaster, [front](https://www.fmicassets.com/Damroot/ZoomJpg/10001/0145212515_gtr_frt_001_rr.jpg) and [back](https://www.fmicassets.com/Damroot/ZoomJpg/10001/0145212515_gtr_back_001_rl.jpg) | the same |
| RG-style body, headstock, rear covers, bolts | Reverb listings of Ibanez RGs: [82768107](https://reverb.com/item/82768107) and [87477948](https://reverb.com/item/87477948) (RG652, front and back), [85628978](https://reverb.com/item/85628978) (RG550, headstock) | the same |
| Bridges, tuners, locking nut | Drawings and product photos of the makers: Hipshot, Gotoh, Floyd Rose, EverTune | `BRIDGES` in data.js, bridges.js, hardware.js |
| Neck profiles | The slope that all the asymmetric ones share: figures 8 to 14 of the EndurNeck patent, [US 9,029,670](https://patents.google.com/patent/US9029670B2/en). Other makers shift other shapes along the neck in the same way: [Shark Guitars](https://sharkguitars.com/blog/guitar-v20-features/the-shark-neck-system). Apart from the slope the cuts are typical shapes, not measured | `profile` in neck.js |
| Truss rod access | Strandberg's [support page](https://support.strandbergguitars.com/article/78-how-to-adjust-truss-rod) and [guide](https://strandbergguitars.com/magazine/how-to-adjust-the-truss-rod-of-your-strandberg-guitar), StewMac's [spoke wheel](https://www.stewmac.com/shop-by-brand/stewmac/spoke-wheel-truss-rod-nut) | `ROD` in neck.js, hardware.js |
| Blade switch and its cap | [Cap 1](https://www.guitarselectric.co.uk/product/5_way_switch_crl_tip_5mm_wide_slot), [cap 2](https://guitarrepairparts.com/products/wd-music-sskw-plastic-5-way-blade-toggle-pickup-selector-switch-tip-white), [switch](https://fender.com/en-US/parts/controls-switches/5-position-stratocaster-pickup-selector-switch/0991367000.html) | electronics.js |
| Pickup covers, coils, screws, rings | Bare Knuckle: [humbucker builder](https://www.bareknucklepickups.co.uk/pickup-builder/humbucker/juggernaut), [single-coil builder](https://www.bareknucklepickups.co.uk/pickup-builder/strat/the-mothers-milk-single-coil), [covers](https://www.bareknucklepickups.co.uk/shop/pickup-covers), [pole screws](https://www.bareknucklepickups.co.uk/shop/humbucker-pole-screws), [rings](https://www.bareknucklepickups.co.uk/shop/pickup-rings). Seymour Duncan: [shop floor custom](https://www.seymourduncan.com/blog/latest-updates/seymour-duncan-shop-floor-custom-options), [custom shop](https://customshop.seymourduncan.com/guitar-custom-shop-options/) | `COVERS`, `BOBBINS`, `SINGLES` in data.js |
| Quilted maple | [The Wood Database](https://www.wood-database.com/quilted-maple/), good for other woods too | `wQuilt` in woods.js |
| Relic | What each level means: [Fender Custom Shop levels](https://www.peachguitars.com/our-blog/gear-guide/fender-custom-shop-relic-guide-every-2025-finish-option-explained.htm), [Andertons](https://blog.andertons.co.uk/learn/relic-guitars). Photos: Reverb listings [94501041](https://reverb.com/item/94501041), [92976409](https://reverb.com/item/92976409) and [89707956](https://reverb.com/item/89707956) (heavy), [77359756](https://reverb.com/item/77359756) and [93115723](https://reverb.com/item/93115723) (medium), [73457805](https://reverb.com/item/73457805) (light), [102130106](https://reverb.com/item/102130106) (lacquer cracks), [51640438](https://reverb.com/item/51640438) and [104618930](https://reverb.com/item/104618930) (maple fretboard and neck) | relic.js |
| Cracked finish | Jackson's crackle paint: [zZounds](https://www.zzounds.com/item--JAC2916343521), Reverb listings [100878663](https://reverb.com/item/100878663), [104026375](https://reverb.com/item/104026375) and [56703342](https://reverb.com/item/56703342) | `crackle` in finish.js |
| Ash | [White ash](https://www.wood-database.com/white-ash/) and [black ash](https://www.wood-database.com/black-ash/) | `W('Ash')`, `W('Swamp Ash')` |
| The options themselves | Taken over from the owner's headless guitar builder | `SECTIONS` |

## Measuring from a photo

Take a straight front or back view. The scale length is the ruler: nut to saddles is 647.7 mm for 25.5". Find the middle line of the neck, turn the photo until it is upright, and read positions off in mm from the saddle line. Check with a second known size, such as the 12th fret at half the scale: the photos used here agree to 0.4 mm. If the two sizes disagree, the photo was taken at an angle: leave it out. Backs are fitted onto the outline of the front, mirrored, by moving, turning and scaling only.

## Getting the files

- **Fender**: the address of a photo contains the model number and the view, `_gtr_frt_001_rr` for the front and `_gtr_back_001_rl` for the back.
- **Reverb** gives a listing as JSON, with links to its photos under `photos[]._links.full.href`: `curl -s -H "Accept-Version: 3.0" https://api.reverb.com/api/listings/<number>`. The photos often include the back. Listings disappear some time after the sale.
- **Hipshot drawings** only load over `https` with a browser's name: `curl -sL -A "Mozilla/5.0" <link> -o drawing.pdf`.
- Some shops refuse scripts with 403 or 429. Try those pages in a browser.
