# NSIDC Sea Ice Index v4.0 -- September median extent (1981-2010)

`median_extent_N_09_1981-2010_polyline_v4.0.{shp,shx,dbf,prj}` is the September
median sea-ice edge for the 1981-2010 climatology, downloaded from the NSIDC
Sea Ice Index v4.0 (NSIDC-0051). Free and open data, citation required:

> Fetterer, F., K. Knowles, W. N. Meier, M. Savoie, and A. K. Windnagel.
> Sea Ice Index, Version 4.0. Boulder, Colorado USA. NSIDC: National Snow and
> Ice Data Center. doi:10.7265/9h8j-4f16

Grid: NSIDC polar stereographic north, Hughes 1980 ellipsoid, lat_ts 70,
lon_0 -45. Rebuild the map layer with `bun run build:arctic-ice`
(`scripts/build-arctic-ice.py`, requires `pyshp` and `pyproj`).
