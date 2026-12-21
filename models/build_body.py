import gzip
import sys

import bpy
import numpy as np
from mathutils import kdtree

MUSCLES = ['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'back', 'traps', 'lowerBack', 'glutes', 'quads', 'hamstrings', 'calves']
FRONT, BACK, AROUND = 'front', 'back', 'around'

SHAPES = {
    'chest': [(FRONT, 0.1, [(0.7, 136), (6, 137.3), (12, 136.6), (15.5, 134), (17.6, 129), (17.4, 125), (15.8, 119.5), (11, 117.4), (6, 118), (2.5, 119.6), (0.7, 122)])],
    'shoulders': [
        (FRONT, 0.35, [(14.2, 138), (18, 141), (25, 139), (29, 130), (28, 124), (25.6, 118.5), (24, 117.5), (21.8, 122.5), (18.8, 127.5), (16.8, 133)]),
        (BACK, 0.35, [(10.5, 136.4), (16, 140), (25, 139), (29, 130), (28, 124), (25.6, 118.5), (24, 118.5), (20.8, 125), (17, 130), (11.5, 133)])
    ],
    'biceps': [(FRONT, 0.15, [(19, 125.5), (22, 123), (24.2, 118.2), (26.5, 117), (30.2, 113), (29.8, 109.6), (26, 109.4), (22, 112.5), (18.2, 117), (16.5, 122)])],
    'triceps': [(BACK, 0.15, [(19.6, 124.5), (23.4, 118.6), (26, 119), (29, 121), (33, 113), (31.8, 109.8), (28, 110), (23, 110.5), (19, 115), (16.5, 121)])],
    'forearms': [(AROUND, 0, [(23.5, 107.5), (29, 108), (35, 111), (39.5, 103), (42, 91), (37.5, 89.8), (33, 88.8), (25.5, 99)])],
    'abs': [
        (FRONT, 0, [(0.5, 115.6), (6.6, 115), (7, 110.6), (0.5, 110.6)]),
        (FRONT, 0, [(0.5, 109.6), (7, 109.6), (7.1, 104.9), (0.5, 104.9)]),
        (FRONT, 0, [(0.5, 103.9), (7.1, 103.9), (7.1, 98.8), (0.5, 98.8)]),
        (FRONT, 0, [(0.5, 97.8), (7, 97.8), (5.6, 91.5), (2.6, 87), (0.5, 86)])
    ],
    'back': [(BACK, 0.3, [(6.4, 129.4), (11, 131), (16.5, 128.4), (21, 123), (19, 115), (17, 108), (12.5, 104.2), (8.2, 106), (3.6, 109.4), (2.4, 112), (4.2, 119)])],
    'traps': [
        (BACK, 0.2, [(-3, 147), (3.5, 147), (5.8, 144), (10, 143.5), (15.6, 140.5), (12.6, 137.2), (8.4, 133.5), (5.6, 128), (3, 120), (0, 111), (-3, 120)]),
        (FRONT, 0.6, [(6.6, 146), (6.6, 142.4), (8.4, 140.8), (13.4, 139), (15.6, 140.6), (9, 145)])
    ],
    'lowerBack': [(BACK, 0, [(0.4, 110.5), (2.6, 107.6), (7, 104.4), (10.8, 102.4), (11.6, 98.4), (8, 95), (4, 93.4), (0.4, 93)])],
    'glutes': [(BACK, 0.1, [(0.5, 92), (5, 93.6), (10, 96.4), (15, 95), (19.5, 89), (20, 81), (14, 76.2), (8, 74.6), (2, 75.2), (0.5, 80)])],
    'quads': [(FRONT, 0.05, [(8, 86), (13, 88.6), (17.5, 87), (22, 76), (22, 64), (20.5, 54), (18, 49.5), (15.6, 51.6), (13, 53.2), (10.4, 50.8), (7.2, 48), (5.4, 54), (4.4, 62), (3.6, 70), (5, 79)])],
    'hamstrings': [(BACK, -0.05, [(1, 73), (8, 73), (14, 74.6), (20, 78), (22, 66), (20.5, 55), (18.5, 46), (15.8, 43.6), (13.6, 48.6), (11.4, 48.6), (9.2, 42.5), (6, 47), (3.5, 57), (1, 66)])],
    'calves': [
        (BACK, 0.25, [(9, 38), (12.5, 40), (15.5, 40.6), (19, 39.6), (22.5, 36), (23, 29), (21, 22), (18.4, 18), (16, 17), (13, 20), (8, 27), (7.5, 33)]),
        (FRONT, 0, [(15.6, 37.5), (19, 38.5), (23, 33), (22, 23), (18.2, 15), (16.8, 23), (15.2, 31)])
    ]
}

SPREAD = 2.5
BULGE = 0.4
DETAIL = 4000
SMALL = 0.15
BUST = 60
BREAST = (0.068, 1.197)
WIDTH = 0.092
FULLER = 0.052
LIFT = 0.012
SCALP = np.array([(-25, 163.4), (-13, 163.2), (-10.6, 160.5), (-8.2, 159), (-7, 155), (-5.6, 155), (-5.6, 158.8), (-3.4, 159.6), (-1, 158), (-0.4, 154.5), (1.2, 151), (9, 150), (9, 175), (-25, 175)])
FEMALE_SCALP = np.concatenate([[(-25, 161.8), (-14, 161.4), (-11.6, 158.6)], SCALP[3:] - (0.45, 4.5)])
BEARD = [(-6.9, 157), (-5.4, 157), (-5.2, 152.5), (-5.6, 149.5), (-8, 147), (-11, 145.3), (-14, 144.8), (-25, 144.8), (-25, 152.4), (-14.6, 152.4), (-13.2, 151.6), (-11.4, 151.4), (-9.4, 152.4), (-7.8, 154.6)]
TIE = np.array([0, 0.04, 1.585])
TAIL = [(0.02, 1.58, 0.014), (0.042, 1.59, 0.0135), (0.05, 1.592, 0.0125), (0.062, 1.591, 0.02), (0.077, 1.578, 0.027), (0.087, 1.55, 0.029), (0.09, 1.515, 0.027), (0.088, 1.475, 0.023), (0.086, 1.44, 0.015), (0.09, 1.415, 0.002)]


def rounded(points):
    points = np.array(points, float)
    for _ in range(3):
        following = np.roll(points, -1, axis=0)
        points = np.stack([points * 0.75 + following * 0.25, points * 0.25 + following * 0.75], 1).reshape(-1, 2)
    return points


def signed_distance(spots, polygon):
    nearest = np.full(len(spots), np.inf)
    inside = np.zeros(len(spots), bool)
    for start, end in zip(polygon, np.roll(polygon, -1, axis=0)):
        edge = end - start
        offset = spots - start
        share = np.clip(offset @ edge / (edge @ edge), 0, 1)
        nearest = np.minimum(nearest, np.linalg.norm(offset - share[:, None] * edge, axis=1))
        crosses = (start[1] > spots[:, 1]) != (end[1] > spots[:, 1])
        if edge[1]:
            inside ^= crosses & (spots[:, 0] < start[0] + (spots[:, 1] - start[1]) / edge[1] * edge[0])
    return np.where(inside, nearest, -nearest)


def muscle_distances(coords, facing):
    spots = np.stack([np.abs(coords[:, 0]), coords[:, 2]], 1) * 100
    result = []
    for name in MUSCLES:
        best = np.full(len(coords), -np.inf)
        for side, overlap, points in SHAPES[name]:
            distance = signed_distance(spots, rounded(points))
            if side != AROUND:
                toward = facing if side == FRONT else -facing
                distance = np.minimum(distance, (toward + overlap) * 8)
            best = np.maximum(best, distance)
        if name == 'traps':
            best = np.minimum(best, (coords[:, 1] + 0.035) * 100)
        result.append(best)
    return np.stack(result, 1)


def neighbour_mean(values, edges, degree):
    total = np.zeros_like(values)
    np.add.at(total, edges[:, 0], values[edges[:, 1]])
    np.add.at(total, edges[:, 1], values[edges[:, 0]])
    return total / degree[:, None]


def read(collection, name, size, kind=np.float32):
    data = np.empty(len(collection) * size, kind)
    collection.foreach_get(name, data)
    return data.reshape(-1, size) if size > 1 else data


def band(values, low, high, soft):
    return np.clip((values - low) / soft, 0, 1) * np.clip((high - values) / soft, 0, 1)


output = sys.argv[sys.argv.index('--') + 1]
scene = bpy.data.scenes.new('Body')
bpy.context.window.scene = scene


def add(name):
    thing = bpy.data.objects[name].copy()
    scene.collection.objects.link(thing)
    return thing


source = add('GEO-body_male_realistic')


def baked(thing):
    bpy.context.view_layer.update()
    return bpy.data.meshes.new_from_object(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()))


def finder(spots):
    tree = kdtree.KDTree(len(spots))
    for index, spot in enumerate(spots):
        tree.insert(spot, index)
    tree.balance()
    return lambda others: np.array([tree.find(other)[1] for other in others])


source.modifiers[0].levels = 1
coarse = baked(source)
source.modifiers[0].levels = 2
mesh = baked(source)
edges = read(mesh.edges, 'vertices', 2, np.int32)
coords = read(mesh.vertices, 'co', 3).astype(float)
same = finder(coords)(read(coarse.vertices, 'co', 3))
degree = np.maximum(np.bincount(edges.ravel(), minlength=len(coords)), 1)

x, y, z = np.abs(coords[:, 0]), coords[:, 1], coords[:, 2]
face = band(z, 1.455, 1.63, 0.03) * band(x, -1, 0.066, 0.015) * np.clip((-0.02 - y) / 0.03, 0, 1)
groin = band(z, 0.745, 0.9, 0.04) * band(x, -1, 0.075, 0.03) * np.clip((0.02 - y) / 0.03, 0, 1)


def smooth(spots, areas):
    for weight, rounds in areas:
        for _ in range(rounds):
            spots += (neighbour_mean(spots, edges, degree) - spots) * weight[:, None]


def place(shape, spots):
    shape.vertices.foreach_set('co', spots.astype(np.float32).ravel())
    shape.update()
    return read(shape.vertices, 'normal', 3).astype(float)


smooth(coords, ((face, 25), (groin, 500)))
normals = place(mesh, coords)
broad = normals.copy()
for _ in range(60):
    broad = neighbour_mean(broad, edges, degree)
broad /= np.maximum(np.linalg.norm(broad, axis=1), 1e-6)[:, None]
distances = muscle_distances(coords, -broad[:, 1])
depth = np.clip(distances.max(1) / SPREAD, 0, 1)
bulge = (np.sin(depth * np.pi / 2) * BULGE / 100)[:, None]
coords += normals * bulge
normals = place(mesh, coords)


def side_distance(spots, polygon):
    return signed_distance(spots[:, 1:] * 100, rounded(polygon))


def raised(distance):
    share = np.clip(distance / 1.5, 0, 1)
    return share * share * (3 - 2 * share)


temples = np.exp(-((np.abs(coords[:, 0]) - 0.052) / 0.016) ** 2) * np.clip((-0.08 - coords[:, 1]) / 0.02, 0, 1)
hair = side_distance(coords, SCALP) - temples
lips = (np.hypot(coords[:, 0] / 0.03, (coords[:, 2] - 1.502) / 0.012) - 1) * 1.2
beard = np.minimum(side_distance(coords, BEARD), lips)
strands = np.sin(coords[:, 0] * 650 + np.sin(coords[:, 1] * 90) * 1.5)
height = 0.003 + 0.009 * np.clip((coords[:, 2] - 1.595) / 0.06, 0, 1) + 0.0005 * strands
coords += normals * (raised(hair) * height + raised(beard) * 0.0015)[:, None]
normals = place(mesh, coords)



def grid(thing):
    plain = bpy.data.objects.new('Grid', thing.data.copy())
    plain.data.vertices.foreach_set('co', read(source.data.vertices, 'co', 3).ravel())
    scene.collection.objects.link(plain)
    divide = plain.modifiers.new('divide', 'SUBSURF')
    divide.subdivision_type = 'SIMPLE'
    divide.levels = 2
    return read(baked(plain).vertices, 'co', 3)


other = add('GEO-body_female_realistic')
other.modifiers[0].levels = 2
female = baked(other)
order = finder(grid(other))(grid(source))
assert len(np.unique(order)) == len(coords)
pairs = lambda values: np.unique(np.sort(values, 1), axis=0)
assert np.array_equal(pairs(order[edges]), pairs(read(female.edges, 'vertices', 2, np.int32)))
female_coords = read(female.vertices, 'co', 3).astype(float)[order]
female = mesh.copy()
x_female, y_female, z_female = np.abs(female_coords[:, 0]), female_coords[:, 1], female_coords[:, 2]
bust = band(z_female, 1.08, 1.27, 0.04) * band(x_female, 0.01, 0.17, 0.03) * np.clip((-0.04 - y_female) / 0.03, 0, 1)
smooth(female_coords, ((face, 25), (groin, 500), (bust, BUST)))
side = np.sign(female_coords[:, 0])
across, along = x_female - BREAST[0], female_coords[:, 2] - BREAST[1]
fuller = np.clip(1 - (across ** 2 + along ** 2) / WIDTH ** 2, 0, 1) ** 1.5 * np.clip((-0.03 - y_female) / 0.06, 0, 1)
female_coords += np.stack([side * across * 0.15, np.full(len(side), -FULLER), along * 0.1 + LIFT], 1) * fuller[:, None]
smooth(female_coords, ((bust, 8),))
female_coords += place(female, female_coords) * bulge
female_normals = place(female, female_coords)
female_hair = side_distance(female_coords, FEMALE_SCALP)
axis = TIE - (0, -0.055, 1.555)
axis /= np.linalg.norm(axis)
from_tie = female_coords - TIE
turn = np.arctan2(from_tie[:, 0], from_tie @ np.cross(axis, (1, 0, 0)))
female_coords += female_normals * (raised(female_hair / 1.6) * (0.007 + 0.0006 * np.sin(turn * 34)))[:, None]
female_normals = place(female, female_coords)

coarse.vertices.foreach_set('co', coords[same].astype(np.float32).ravel())
coarse.update()
body = bpy.data.objects.new('Body', coarse)
scene.collection.objects.link(body)
x, z = x[same], z[same]
detail = np.flatnonzero((z > 1.45) | (z < 0.11) | (x > 0.355))
group = body.vertex_groups.new(name='detail')
group.add(detail.tolist(), 1, 'REPLACE')
reduce = body.modifiers.new('reduce', 'DECIMATE')
reduce.ratio = 1 - (len(detail) - DETAIL) / len(same)
reduce.vertex_group = 'detail'
reduce.vertex_group_factor = 1000
reduce.use_collapse_triangulate = True
light = baked(body)
padded = lambda values, width: np.pad(values, ((0, 0), (0, width - values.shape[1])))
nearest_to = finder(coords)


def tail(rings, sides):
    knots = np.array(TAIL)
    line = np.stack([np.interp(np.linspace(0, len(knots) - 1, rings * 8), np.arange(len(knots)), knots[:, k]) for k in range(3)], 1)
    for _ in range(rings):
        line[1:-1] = (line[:-2] + line[1:-1] * 2 + line[2:]) / 4
    line = line[np.linspace(0, len(line) - 1, rings).round().astype(int)]
    ahead = np.gradient(line[:, :2], axis=0)
    ahead /= np.linalg.norm(ahead, axis=1)[:, None]
    angle = np.arange(sides) / sides * 2 * np.pi
    radius = line[:, 2:] * (1 + 0.06 * np.cos(angle * 7))
    points = np.stack([radius * np.cos(angle), line[:, :1] - ahead[:, 1:] * radius * np.sin(angle), line[:, 1:2] + ahead[:, :1] * radius * np.sin(angle)], 2).reshape(-1, 3)
    ring, side = np.meshgrid(np.arange(rings - 1), np.arange(sides), indexing='ij')
    a, b = (ring * sides + side).ravel(), (ring * sides + (side + 1) % sides).ravel()
    triangles = np.concatenate([np.stack([a, b + sides, b], 1), np.stack([a, a + sides, b + sides], 1)])
    shape = bpy.data.meshes.new('Tail')
    shape.from_pydata(points.tolist(), [], triangles.tolist())
    return points, read(shape.vertices, 'normal', 3), triangles


def pack(points, normal):
    position = np.stack([points[:, 0], points[:, 2] - 0.84, -points[:, 1]], 1) / 0.9
    direction = np.stack([normal[:, 0], normal[:, 2], -normal[:, 1]], 1)
    assert np.abs(position).max() <= 1
    return padded(np.round(position * 32767).astype('<i2'), 4).tobytes() + padded(np.round(direction * 127).astype('i1'), 4).tobytes()


def write(path, parts):
    data = gzip.compress(b''.join(parts), 9, mtime=0)
    with open(path, 'wb') as file:
        file.write(data)
    print('BODY', path, len(data), 'bytes')


def save(shape, path, rings, sides):
    shape.calc_loop_triangles()
    points = read(shape.vertices, 'co', 3)
    triangles = read(shape.loop_triangles, 'vertices', 3, np.int32)
    nearest = nearest_to(points)
    weights = np.clip(0.5 + np.column_stack([distances / SPREAD, hair, female_hair, beard])[nearest] / 2, 0, 1)
    female_points = female_coords[nearest] + points - coords[nearest]
    tail_points, tail_normals, tail_triangles = tail(rings, sides)
    hidden = (tail_points - TIE) * 0.1 + (0, -0.03, 1.6)
    triangles = np.concatenate([triangles, tail_triangles + len(points)])
    points = np.concatenate([points, hidden])
    weights = np.concatenate([weights, np.tile(np.arange(16) == 14, (len(hidden), 1))])
    assert len(points) < 65536
    print('SIZE', len(points), 'vertices', len(triangles), 'triangles')
    write(path, [
        np.array([len(points), triangles.size], '<u4').tobytes(),
        pack(points, np.concatenate([normals[nearest], tail_normals])),
        np.round(weights * 255).astype('u1').tobytes(),
        triangles.astype('<u2').tobytes()
    ])
    write(path.replace('body', 'body-female'), [pack(np.concatenate([female_points, tail_points]), np.concatenate([female_normals[nearest], tail_normals]))])


save(light, output, 28, 28)
little = bpy.data.objects.new('Small', light)
scene.collection.objects.link(little)
shrink = little.modifiers.new('shrink', 'DECIMATE')
shrink.ratio = SMALL
shrink.use_collapse_triangulate = True
save(baked(little), output.replace('.bin', '-small.bin'), 12, 8)
