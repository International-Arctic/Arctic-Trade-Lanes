# Chain liquidity -- Top 100 by LP score (CoinMarketCap-joined where CMC has a chain entry)

Snapshot: 2026-12-14 · 276 chains measured · TVL $59.37B · 24h DEX $3.37B · grades A 9 / B 10

Source: DefiLlama chains + DEX overview; CMC chain ids joined where published. `lpScore` = 45% log TVL depth + 35% log 24h DEX flow + 20% venue breadth (0-100). Calibration: rho(score, 24h volume) 0.868, rho(score, turnover) 0.753. Rebuild: `node scripts/build-chain-liquidity.mjs`; allocation: `node scripts/lp-mm-plan.mjs`.

| # | Chain | CMC id | TVL | 24h DEX | Turnover | LP | Grade | Tier | Top venue |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Ethereum | 1027 | $32.23B | $657.2M | 2.00% | 98 | A | T1/F1 | Uniswap V4 |
| 2 | Solana | 5426 | $4.03B | $752.9M | 18.70% | 94 | A | T1/F1 | PumpSwap |
| 3 | Base | - | $3.83B | $613.4M | 16.00% | 93 | A | T1/F1 | Aero Slipstream |
| 4 | BSC | 1839 | $3.62B | $485.4M | 13.40% | 92 | A | T1/F1 | PancakeSwap AMM V3 |
| 5 | Hyperliquid L1 | 32196 | $2.22B | $151.2M | 6.80% | 85 | A | T1/F1 | Hyperliquid Spot Orderbook |
| 6 | Tron | 1958 | $3.91B | $33.2M | 0.80% | 82 | A | T1/F2 | SunSwap V4 |
| 7 | Robinhood Chain | - | $947.2M | $163.0M | 17.20% | 82 | A | T2/F1 | Uniswap V4 |
| 8 | Arbitrum | 11841 | $1.07B | $68.6M | 6.40% | 79 | A | T2/F2 | Uniswap V3 |
| 9 | Polygon | 28321 | $598.9M | $93.5M | 15.60% | 77 | A | T2/F2 | Polymarket International |
| 10 | Avalanche | 5805 | $405.6M | $29.6M | 7.30% | 71 | B | T3/F3 | Pharaoh V3 |
| 11 | Ink | - | $690.1M | $12.7M | 1.80% | 70 | B | T2/F3 | Uniswap V4 |
| 12 | Monad | 30495 | $641.6M | $11.7M | 1.80% | 70 | B | T2/F3 | Uniswap V4 |
| 13 | Near | 6535 | $117.3M | $101.0M | 86.10% | 70 | B | T2/F1 | NEAR Intents |
| 14 | Arc | - | $559.6M | $12.0M | 2.10% | 69 | B | T2/F3 | Uniswap V3 |
| 15 | Anubis | - | $441.6M | $11.3M | 2.60% | 68 | B | T3/F3 | RocketSwap Anubis V2 |
| 16 | X Layer | - | $342.7M | $14.4M | 4.20% | 67 | B | T3/F3 | Uniswap V4 |
| 17 | OP Mainnet | 11840 | $366.0M | $9.2M | 2.50% | 66 | B | T3/F3 | EtherFi Cash Liquid |
| 18 | Sui | 20947 | $340.1M | $8.1M | 2.40% | 65 | B | T3/F3 | DeepBook V3 |
| 19 | Plasma | - | $343.3M | $2.6M | 0.80% | 61 | B | T3/F4 | Plasma One |
| 20 | Stellar | 512 | $147.7M | $1.8M | 1.20% | 56 | C | T3/F4 | Stellar DEX |
| 21 | Starknet | 22691 | $30.8M | $9.3M | 30.10% | 54 | C | T3/F3 | Ekubo |
| 22 | Flare | 4172 | $98.2M | $1.6M | 1.70% | 53 | C | T3/F4 | SparkDEX V4 |
| 23 | PulseChain | 11145 | $50.2M | $3.8M | 7.60% | 53 | C | T3/F4 | PulseX V1 |
| 24 | THORChain | 4157 | $23.8M | $55.7M | 234.30% | 53 | C | T2/F2 | THORChain DEX |
| 25 | Cronos | 3635 | $63.4M | $2.0M | 3.10% | 52 | C | T3/F4 | VVS Standard |
| 26 | Canton | 37263 | $13.4M | $15.5M | 115.60% | 52 | C | T3/F3 | Temple |
| 27 | Mantle | 27075 | $47.7M | $2.6M | 5.40% | 51 | C | T4/F4 | Agni Finance |
| 28 | Elysium | 39070 | $12.3M | $10.2M | 82.70% | 50 | C | T3/F3 | Aero Slipstream |
| 29 | Unichain | - | $16.9M | $5.4M | 31.90% | 49 | C | T3/F3 | Uniswap V3 |
| 30 | Sei | 23149 | $14.4M | $5.6M | 38.80% | 49 | C | T3/F3 | Saphyre V3 |
| 31 | Stable | - | $321.5M | $535 | 0.00% | 48 | C | T3/F4 | GASSSS |
| 32 | TON | 11419 | $33.0M | $1.8M | 5.40% | 48 | C | T4/F4 | STON.fi |
| 33 | Aptos | 21794 | $27.0M | $1.9M | 7.10% | 48 | C | T4/F4 | ThalaSwap V3 |
| 34 | Bitcoin | 1 | $553.2M | $125.9K | 0.00% | 47 | C | T2/F4 | LN Exchange Spot |
| 35 | Cardano | 2010 | $36.3M | $760.6K | 2.10% | 46 | C | T4/F4 | Minswap DEX |
| 36 | Algorand | 4030 | $28.6M | $419.1K | 1.50% | 43 | D | T4/F4 | Tinyman |
| 37 | Injective | - | $15.1M | $1.0M | 6.70% | 43 | D | T4/F4 | TrueCurrent |
| 38 | Hedera | 4642 | $18.2M | $733.0K | 4.00% | 42 | D | T4/F4 | SaucerSwap V2 |
| 39 | Stacks | 4847 | $41.1M | $102.2K | 0.20% | 41 | D | T4/F4 | Bitflow |
| 40 | Tempo | - | $62.5M | $2.1K | 0.00% | 40 | D | T3/F4 | Uniswap V4 |
| 41 | Morph | - | $18.5M | $338.6K | 1.80% | 40 | D | T4/F4 | BulbaSwap V3 |
| 42 | Celo | 5567 | $11.1M | $715.9K | 6.50% | 40 | D | T4/F4 | Uniswap V3 |
| 43 | Berachain | 24647 | $20.2M | $199.4K | 1.00% | 39 | D | T4/F4 | Kodiak V3 |
| 44 | Sonic | - | $9.7M | $561.5K | 5.80% | 39 | D | T4/F4 | Shadow Exchange CLMM |
| 45 | Linea | - | $15.3M | $182.6K | 1.20% | 38 | D | T4/F4 | Etherex CL |
| 46 | Provenance | 19960 | $87.0M | $568.7K | 0.70% | 36 | D | T3/F4 | Figure Markets Exchange |
| 47 | Fraxtal | - | $14.0M | $91.1K | 0.70% | 36 | D | T4/F4 | Frax Swap |
| 48 | Soneium | - | $9.2M | $46.7K | 0.50% | 33 | D | T4/F4 | Uniswap V4 |
| 49 | MegaETH | - | $7.3M | $95.8K | 1.30% | 33 | D | T4/F4 | Kumbaya |
| 50 | Flow | 4558 | $7.4M | $53.7K | 0.70% | 32 | D | T4/F4 | FlowSwap V3 |
| 51 | Kava | 4846 | $8.5M | $13.4K | 0.20% | 31 | D | T4/F4 | HARD Swap |
| 52 | RISE | - | $31.4M | $41 | 0.00% | 30 | D | T4/F4 | Icarus CL |
| 53 | Scroll | - | $3.8M | $26.9K | 0.70% | 29 | D | T4/F4 | SyncSwap |
| 54 | Tezos | 2011 | $17.6M | $1.1K | 0.00% | 28 | D | T4/F4 | SpicySwap |
| 55 | Manta | 13631 | $3.1M | $47.9K | 1.60% | 28 | D | T4/F4 | Quickswap V3 |
| 56 | Aurora | 14803 | $3.0M | $24.4K | 0.80% | 28 | D | T4/F4 | Trisolaris |
| 57 | Abstract | - | $1.7M | $84.3K | 5.00% | 27 | D | T4/F4 | SakuraSwap CLMM |
| 58 | ApeChain | 18876 | $1.3M | $95.6K | 7.60% | 27 | D | T4/F4 | Ape Church |
| 59 | Ronin | 14101 | $7.0M | $119.0K | 1.70% | 26 | D | T4/F4 | Katana DEX |
| 60 | Fantom | 3513 | $2.1M | $2.3K | 0.10% | 26 | D | T4/F4 | SpiritSwap AMM |
| 61 | Pharos | 39682 | $159.4M | $0 | 0.00% | 25 | D | T3/F4 | - |
| 62 | Katana | 38769 | $22.5M | $103.3K | 0.50% | 25 | D | T4/F4 | SushiSwap V3 |
| 63 | XDC | 2634 | $1.7M | $11.9K | 0.70% | 25 | D | T4/F4 | XSwap V3 |
| 64 | Metis | 9640 | $1.4M | $23.1K | 1.60% | 25 | D | T4/F4 | NetSwap |
| 65 | IoTeX | 2777 | $1.3M | $11.1K | 0.80% | 25 | D | T4/F4 | Mimo V2 |
| 66 | Hemi | 38159 | $730.9K | $93.6K | 12.80% | 25 | D | T4/F4 | SushiSwap V3 |
| 67 | Boba | 14556 | $1.4M | $1.1K | 0.10% | 24 | D | T4/F4 | Uniswap V3 |
| 68 | Dexalot | 18732 | $1.0M | $3.5M | 339.50% | 24 | D | T4/F4 | Dexalot DEX |
| 69 | Somnia | 37637 | $979.6K | $27.2K | 2.80% | 24 | D | T4/F4 | MEV-X Homelander |
| 70 | 0G | 38337 | $504.0K | $71.7K | 14.20% | 24 | D | T4/F4 | Comfy DEX |
| 71 | Bitcoincash | 1831 | $4.1M | $61.1K | 1.50% | 23 | D | T4/F4 | Cauldron |
| 72 | Initia | 33120 | $3.3M | $1.2M | 35.40% | 23 | D | T4/F4 | InitiaDEX |
| 73 | Merlin | 30712 | $4.9M | $1.6K | 0.00% | 22 | D | T4/F4 | MerlinSwap |
| 74 | Astar | 12885 | $639.4K | $1.4K | 0.20% | 22 | D | T4/F4 | ArthSwap V2 |
| 75 | Supra | 34240 | $401.0K | $13.5K | 3.40% | 22 | D | T4/F4 | Atmos DEX |
| 76 | Mode | 31016 | $394.9K | $1.9K | 0.50% | 22 | D | T4/F4 | KIM Exchange V2 |
| 77 | CORE | 23254 | $299.1K | $10.3K | 3.40% | 22 | D | T4/F4 | ArcherSwap |
| 78 | Fuse | 5634 | $239.4K | $14.8K | 6.20% | 22 | D | T4/F4 | Voltage V4 |
| 79 | Gnosis | 1659 | $66.5M | $0 | 0.00% | 21 | D | T3/F4 | - |
| 80 | BOB | 38970 | $3.4M | $110 | 0.00% | 21 | D | T4/F4 | Uniswap V3 |
| 81 | XO | - | $126.5K | $3.7M | 2912.60% | 21 | D | T4/F4 | XO Market |
| 82 | VeChain | 3077 | $123.1K | $10.6K | 8.60% | 21 | D | T4/F4 | BetterSwap V2 |
| 83 | Mixin | 2349 | $58.3M | $0 | 0.00% | 20 | D | T3/F4 | - |
| 84 | dYdX | 28324 | $53.6M | $0 | 0.00% | 20 | D | T3/F4 | - |
| 85 | GateLayer | - | $2.3M | $11.7K | 0.50% | 20 | D | T4/F4 | Gate Swap Spot |
| 86 | Vara | 28067 | $3.9K | $739 | 18.70% | 20 | D | T4/F4 | GrowStreams Payments |
| 87 | Rootstock | 3701 | $41.8M | $0 | 0.00% | 18 | D | T4/F4 | - |
| 88 | Osmosis | 12220 | $4.8M | $100.0K | 2.10% | 18 | D | T4/F4 | Osmosis DEX |
| 89 | ALEO | 32193 | $2.1M | $381.1K | 18.40% | 18 | D | T4/F4 | Shield Swap |
| 90 | Doma | - | $995.4K | $732.1K | 73.60% | 18 | D | T4/F4 | Doma DEX V3 |
| 91 | XPR Network | 5350 | $30.8M | $0 | 0.00% | 17 | D | T4/F4 | - |
| 92 | Citrea | 39916 | $6.6M | $15.3K | 0.20% | 17 | D | T4/F4 | Satsuma |
| 93 | Conflux | 7334 | $5.6M | $21.1K | 0.40% | 17 | D | T4/F4 | Swappi |
| 94 | ZIG Chain | 9260 | $1.8M | $337.6K | 18.60% | 17 | D | T4/F4 | OroSwap |
| 95 | Vaulta | 1765 | $27.4M | $0 | 0.00% | 16 | D | T4/F4 | - |
| 96 | XRPL | 52 | $25.4M | $0 | 0.00% | 16 | D | T4/F4 | - |
| 97 | Fluent | 39666 | $6.2M | $4.2K | 0.10% | 16 | D | T4/F4 | FluxFlow V3 |
| 98 | KCC | 2087 | $527.7K | $9.1K | 1.70% | 16 | D | T4/F4 | MojitoSwap |
| 99 | Peaq | 14588 | $374.9K | $21.9K | 5.80% | 16 | D | T4/F4 | MachineX CL |
| 100 | Igra | - | $234.3K | $41.6K | 17.80% | 16 | D | T4/F4 | ZealousSwap |

Reading: depth ranks a chain for LP credibility, turnover ranks it for fee income. `lp-mm-plan.json` tilts inside the caps by turnover; never re-rank by vibes.
