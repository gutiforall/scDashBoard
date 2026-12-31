"""The places that the game's files have, for the page where one looks for where to go (LOCATIONS › Explore).

The user of the panel, 2026-12-31: "entrar en localizaciones, elegir el sistema, luego el sistema planetario, luego la
luna o planeta y por último el punto exacto, y un buscador donde pueda escribir directamente". The page asks for all of
it once, and looks through it by itself; how far each one is goes apart, for a planet.
"""

import re

from ..atlas.spots import far

MOON = re.compile(r"(.*\d)[a-z]")  # "Stanton3b" goes round "Stanton3"
UP_THERE = "Station"               # in orbit: nobody knows whether it goes with the ground


def of(atlas) -> dict:
    """{"made", "systems": [{"id", "name", "planets": [{"id", "name", "bodies": [{"id", "name", "places": [[number, name,
    kind, area, its name in English], ...]}]}]}]}, in the order of the atlas; `made` changes when the numbers do."""
    if atlas is None:
        return {"made": "", "systems": []}
    on, systems = {}, {}
    for number, place in enumerate(atlas.places):
        if any(place.km) and place.kind != UP_THERE:
            on.setdefault(place.body, []).append([number, place.name, place.kind, place.area, place.english])
    for body in sorted(atlas.bodies.values(), key=lambda body: body.id):  # a planet before its moons
        round_it = MOON.fullmatch(body.id)
        planet = atlas.bodies.get(round_it[1], body) if round_it else body
        planets = systems.setdefault(body.system, {})
        planets.setdefault(planet.id, {"id": planet.id, "name": planet.name, "bodies": []})["bodies"].append({"id": body.id, "name": body.name, "places": on.get(body.id, [])})
    return {"made": f"{atlas.build} {len(atlas.places)}",
            "systems": [{"id": system, "name": system.capitalize(), "planets": list(planets.values())} for system, planets in systems.items()]}


class Directory:
    """Asked by the page: {} for the places, {"body": id} for how far the ones of that body are, by their numbers."""

    def __init__(self, places, spots):
        self._places, self._spots = places, spots  # helpers.atlas.spots.Finder or None; the service of the saved spots, or None
        self._made = None, None

    def asked(self, data) -> dict:
        finder = self._places()
        atlas = finder.atlas if finder is not None else None
        body = data.get("body")
        if isinstance(body, str):
            return {"far": {} if self._spots is None or atlas is None else {number: far(km) for number, km in self._spots.far_places(body).items()}}
        if self._made[0] is not atlas or atlas is None:
            self._made = atlas, of(atlas)
        return self._made[1]
