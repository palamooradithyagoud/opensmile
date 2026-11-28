"""Generate a high-detail 3D anatomical cutaway molar GLB with realistic front-only gum.

Outputs public/models/molar_case1.glb containing:
- Enamel_Layer: Solid porcelain-ivory T6 molar crown with clean back (-Z) cutaway
- Dentin_Layer: Solid warm golden-tan dentin with back (-Z) stepped cutaway
- Cementum_Layer: Solid pale sage-ivory 2-root sheath with back (-Z) cutaway
- Pulp_Chamber: Solid hollowed deep-rose pulp chamber & 2 root canal linings
- Nerve_Bundle: Realistic branching golden-ivory dental nerves inside both canals
- Pulp_Vessels: Arterial crimson capillary/arteriole strands
- Pulp_Veins: Venous blue venule strands
- Gingiva_Collar: Wide horizontal zero-gap front-only (+Z) pink gum ridge (culled from back)
- Blood_Pool: Crimson blood pool seated in the occlusal cavity
- Pus_Pool: Creamy yellow purulent exudate pool for abscess simulation
- Caries_0 .. Caries_27: 28 dark brown removable cavity nodules in the occlusal groove
"""

from pathlib import Path
import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial

SOURCE_TEETH_GLB = Path(
    r"C:\Users\mohammed ibrahim\.gemini\antigravity\brain\1071bed2-859f-4886-b779-663f6de3f56b\.user_uploaded\media_1795874078419_81b8ea74.glb"
)


def make_pbr_mesh(
    mesh: trimesh.Trimesh,
    rgba: list[int],
    roughness: float,
    metallic: float = 0.0,
    alpha_mode: str = "OPAQUE",
) -> trimesh.Trimesh:
    """Attach a PBRMaterial with explicit RGBA baseColorFactor to a Trimesh."""
    material = PBRMaterial(
        baseColorFactor=rgba,
        roughnessFactor=roughness,
        metallicFactor=metallic,
        alphaMode=alpha_mode,
        doubleSided=(alpha_mode == "BLEND"),
    )
    mesh.visual = trimesh.visual.TextureVisuals(material=material)
    return mesh


def make_box(bounds_min: list[float], bounds_max: list[float]) -> trimesh.Trimesh:
    """Create an axis-aligned boolean cutter box."""
    extents = np.array(bounds_max) - np.array(bounds_min)
    center = (np.array(bounds_max) + np.array(bounds_min)) / 2.0
    box = trimesh.creation.box(extents=extents)
    box.apply_translation(center)
    return box


def extract_clean_molar() -> trimesh.Trimesh:
    """Extract the real wide multi-cusp molar (T6) and remove its 3rd front-center root."""
    scene = trimesh.load(SOURCE_TEETH_GLB)
    geom = list(scene.geometry.values())[0]
    v = geom.vertices
    f = geom.faces

    idx = np.where((v[:, 0] > 26.0) & (v[:, 0] < 64.0))[0]
    mask = np.isin(f, idx).all(axis=1)
    molar = trimesh.Trimesh(vertices=v.copy(), faces=f[mask].copy())
    molar.remove_unreferenced_vertices()
    molar.merge_vertices()

    molar.apply_transform(trimesh.transformations.rotation_matrix(-np.pi / 2.0, [1, 0, 0]))
    center = (molar.bounds[0] + molar.bounds[1]) / 2.0
    scale = 1.90 / max(float(molar.bounds[1][1] - molar.bounds[0][1]), 1e-4)
    molar.apply_translation(-center)
    molar.apply_scale(scale)
    trimesh.repair.fix_inversion(molar)

    # Cleanly remove T6's 3rd anterior palatal root so only the 2 symmetric roots remain
    third_root_cutter = make_box([-0.14, -1.10, 0.05], [0.14, -0.22, 0.45])
    molar_2root = trimesh.boolean.difference([molar, third_root_cutter], engine="manifold")
    return molar_2root


def build_tapered_tube(
    points: np.ndarray,
    radii: np.ndarray,
    sections: int = 16,
) -> trimesh.Trimesh:
    """Sweep a circular cross-section along a 3D spine with varying radii."""
    n_spine = len(points)
    tangents = np.gradient(points, axis=0)
    tangents /= np.linalg.norm(tangents, axis=1, keepdims=True) + 1e-8

    thetas = np.linspace(0.0, 2.0 * np.pi, sections, endpoint=False)
    vertices = []

    for i in range(n_spine):
        t = tangents[i]
        ref = np.array([0.0, 0.0, 1.0]) if abs(t[2]) < 0.9 else np.array([1.0, 0.0, 0.0])
        u = np.cross(t, ref)
        u /= np.linalg.norm(u) + 1e-8
        v = np.cross(t, u)

        r = radii[i]
        for th in thetas:
            offset = (np.cos(th) * u + np.sin(th) * v) * r
            vertices.append(points[i] + offset)

    start_cap = len(vertices)
    vertices.append(points[0])
    end_cap = len(vertices)
    vertices.append(points[-1])

    faces = []
    for i in range(n_spine - 1):
        for j in range(sections):
            jn = (j + 1) % sections
            a = i * sections + j
            b = i * sections + jn
            c = (i + 1) * sections + jn
            d = (i + 1) * sections + j
            faces.append([a, b, c])
            faces.append([a, c, d])

    for j in range(sections):
        jn = (j + 1) % sections
        faces.append([start_cap, jn, j])
        base = (n_spine - 1) * sections
        faces.append([end_cap, base + j, base + jn])

    return trimesh.Trimesh(vertices=np.array(vertices), faces=np.array(faces))


def build_pulp_cavity_and_triad(
    molar_mesh: trimesh.Trimesh,
) -> tuple[trimesh.Trimesh, trimesh.Trimesh, trimesh.Trimesh, trimesh.Trimesh]:
    """Build hollowed 2-root pulp chamber + internal nerve, artery, and vein triad."""
    roots = molar_mesh.vertices[molar_mesh.vertices[:, 1] < -0.65]
    left_pts_raw = roots[roots[:, 0] < -0.05]
    right_pts_raw = roots[roots[:, 0] > 0.05]
    left_raw = left_pts_raw.mean(axis=0) if len(left_pts_raw) else np.array([-0.21, -0.78, -0.07])
    right_raw = right_pts_raw.mean(axis=0) if len(right_pts_raw) else np.array([0.19, -0.78, -0.08])

    left_tip = np.array([left_raw[0] * 0.92, -0.78, left_raw[2]])
    right_tip = np.array([right_raw[0] * 0.92, -0.78, right_raw[2]])

    pulp_outer = molar_mesh.copy()
    pulp_outer.apply_scale([0.52, 0.52, 0.50])
    pulp_outer.apply_translation([0.0, 0.18, 0.0])

    ts = np.linspace(0.0, 1.0, 20)
    left_canal_pts = np.column_stack(
        [
            -0.06 + (left_tip[0] + 0.06) * (ts**0.9),
            0.06 + (left_tip[1] - 0.06) * ts,
            left_tip[2] * ts,
        ]
    )
    right_canal_pts = np.column_stack(
        [
            0.06 + (right_tip[0] - 0.06) * (ts**0.9),
            0.06 + (right_tip[1] - 0.06) * ts,
            right_tip[2] * ts,
        ]
    )
    canal_radii = 0.060 * (1.0 - 0.72 * ts)
    pulp_shell = trimesh.boolean.union(
        [
            pulp_outer,
            build_tapered_tube(left_canal_pts, canal_radii, sections=16),
            build_tapered_tube(right_canal_pts, canal_radii, sections=16),
        ],
        engine="manifold",
    )

    nerve_parts: list[trimesh.Trimesh] = []
    artery_parts: list[trimesh.Trimesh] = []
    vein_parts: list[trimesh.Trimesh] = []

    for tip, sign in [(left_tip, -1.0), (right_tip, 1.0)]:
        base_x = sign * 0.055 + (tip[0] - sign * 0.055) * (ts**0.9)
        base_y = 0.18 + (tip[1] - 0.18) * ts
        base_z = -0.02 + (tip[2] + 0.02) * ts

        for idx, (ox, oz, r_mult) in enumerate([(0.0, 0.0, 1.0), (0.008, -0.007, 0.56)]):
            pts = np.column_stack(
                [
                    base_x + ox + 0.004 * np.sin(ts * 6.0 + idx),
                    base_y,
                    base_z + oz + 0.004 * np.cos(ts * 5.0 + idx),
                ]
            )
            nerve_parts.append(
                build_tapered_tube(pts, (0.014 - 0.009 * ts) * r_mult, sections=12)
            )

        art_pts = np.column_stack(
            [base_x - 0.009 * sign + 0.004 * np.cos(ts * 5.5), base_y, base_z - 0.006]
        )
        artery_parts.append(build_tapered_tube(art_pts, 0.008 - 0.005 * ts, sections=10))

        vein_pts = np.column_stack(
            [base_x + 0.009 * sign - 0.004 * np.sin(ts * 5.0), base_y, base_z + 0.005]
        )
        vein_parts.append(build_tapered_tube(vein_pts, 0.007 - 0.004 * ts, sections=10))

    bridge_t = np.linspace(-1.0, 1.0, 12)
    bridge_pts = np.column_stack(
        [0.065 * bridge_t, 0.20 + 0.02 * np.cos(bridge_t * 1.5), -0.02 * np.ones_like(bridge_t)]
    )
    nerve_parts.append(build_tapered_tube(bridge_pts, 0.014 * np.ones_like(bridge_t), sections=10))

    ht = np.linspace(0.0, 1.0, 12)
    for hx, hy, hz in [
        (0.14, 0.48, 0.04),
        (-0.14, 0.48, 0.04),
        (0.13, 0.46, -0.08),
        (-0.13, 0.46, -0.08),
    ]:
        sx = 0.05 if hx > 0 else -0.05
        pts = np.column_stack(
            [sx + (hx - sx) * (ht**0.85), 0.21 + (hy - 0.21) * ht, -0.02 + hz * (ht**0.9)]
        )
        nerve_parts.append(build_tapered_tube(pts, 0.012 * (1.0 - 0.7 * ht), sections=8))

        art_pts = np.column_stack(
            [
                sx + (hx * 0.9 - sx) * (ht**0.85) - 0.005,
                0.21 + (hy - 0.23) * ht,
                -0.02 + hz * 0.85 * ht,
            ]
        )
        artery_parts.append(build_tapered_tube(art_pts, 0.006 * (1.0 - 0.7 * ht), sections=6))

    return (
        pulp_shell,
        trimesh.util.concatenate(nerve_parts),
        trimesh.util.concatenate(artery_parts),
        trimesh.util.concatenate(vein_parts),
    )


def build_realistic_front_gum(molar: trimesh.Trimesh) -> trimesh.Trimesh:
    """Build a natural wide horizontal alveolar gum ridge fitted tightly around the front (+Z).

    Uses CSG subtraction of the tooth so there is zero gap around the enamel neck, and strips
    back-plane triangles so THREE.FrontSide renders zero gum from the backside (-Z).
    """
    gum_mound = trimesh.creation.icosphere(subdivisions=4, radius=1.0)
    v = gum_mound.vertices.copy()
    # Wide horizontal jaw-gum arch (wider in X than tall in Y), gentle rounded ridge
    v[:, 0] *= 0.82
    v[:, 2] *= 0.46
    # Flatten bottom slightly like a sculpted jaw cross-section, with scalloped cervical top
    scallop = 0.06 * (1.0 - np.exp(-((v[:, 0] / 0.32) ** 2))) * np.clip(v[:, 1], 0.0, 1.0)
    v[:, 1] = np.where(v[:, 1] > 0, v[:, 1] * 0.24, v[:, 1] * 0.62) - 0.14 + scallop
    gum_mound.vertices = v

    # Boolean-subtract the molar so the gum hugs the exact tooth neck with zero gap,
    # and slice off the back half (z < 0.01)
    cut_back = make_box([-1.2, -1.5, -1.2], [1.2, 0.8, 0.01])
    gum_solid = trimesh.boolean.difference([gum_mound, molar, cut_back], engine="manifold")

    # Remove flat back-cut faces (centroid z <= 0.025 and normal z < -0.2) so backside sees zero gum
    tri_centers = gum_solid.triangles_center
    tri_normals = gum_solid.face_normals
    keep_mask = ~((tri_centers[:, 2] <= 0.025) & (tri_normals[:, 2] < -0.25))
    gum_front_only = trimesh.Trimesh(
        vertices=gum_solid.vertices.copy(),
        faces=gum_solid.faces[keep_mask].copy(),
    )
    gum_front_only.remove_unreferenced_vertices()
    return gum_front_only


def build_caries_nodules(
    enamel_mesh: trimesh.Trimesh,
    count: int = 28,
    seed: int = 42,
) -> list[tuple[str, trimesh.Trimesh]]:
    """Generate 28 dark brown caries nodules seated in the top occlusal fossa."""
    rng = np.random.default_rng(seed)
    nodules: list[tuple[str, trimesh.Trimesh]] = []
    top_verts = enamel_mesh.vertices[enamel_mesh.vertices[:, 1] > 0.62]

    targets_xz: list[tuple[float, float]] = []
    for i in range(count):
        if i < 14:
            r = rng.uniform(0.0, 0.12)
            theta = rng.uniform(0.0, 2.0 * np.pi)
            targets_xz.append((r * np.cos(theta), r * np.sin(theta)))
        elif i < 21:
            targets_xz.append((rng.uniform(-0.22, 0.22), rng.normal(0.0, 0.032)))
        else:
            targets_xz.append((rng.normal(0.0, 0.032), rng.uniform(-0.18, 0.18)))

    for idx, (px, pz) in enumerate(targets_xz):
        dist2 = (top_verts[:, 0] - px) ** 2 + (top_verts[:, 2] - pz) ** 2
        surface_y = float(top_verts[int(np.argmin(dist2)), 1])
        nodule = trimesh.creation.icosphere(subdivisions=2, radius=1.0)
        noise = rng.uniform(0.72, 1.25, size=(len(nodule.vertices), 1))
        rad = rng.uniform(0.022, 0.038)
        nodule.vertices = nodule.vertices * noise * np.array([rad, rad * 0.78, rad])
        nodule.vertices += np.array([px, surface_y - 0.008, pz])

        shade = int(rng.integers(-8, 10))
        rgba = [
            int(np.clip(64 + shade, 35, 95)),
            int(np.clip(38 + shade, 20, 65)),
            int(np.clip(22 + shade, 10, 45)),
            255,
        ]
        make_pbr_mesh(nodule, rgba=rgba, roughness=0.88, metallic=0.0, alpha_mode="OPAQUE")
        nodules.append((f"Caries_{idx}", nodule))

    return nodules


def main() -> None:
    root_dir = Path(__file__).resolve().parent.parent
    out_path = root_dir / "public" / "models" / "molar_case1.glb"
    out_path.parent.mkdir(parents=True, exist_ok=True)

    molar = extract_clean_molar()

    # Back (-Z) stepped cutaway aligned cleanly along both symmetric roots
    cut_enamel = make_box([-0.8, -1.2, -0.8], [0.8, 0.62, -0.09])
    cut_dentin = make_box([-0.8, -1.2, -0.8], [0.8, 0.56, -0.05])
    cut_pulp_back = make_box([-0.8, -1.2, -0.8], [0.8, 0.52, -0.04])

    crown_mask = make_box([-0.8, -0.02, -0.8], [0.8, 1.2, 0.8])
    root_mask = make_box([-0.8, -1.2, -0.8], [0.8, -0.02, 0.8])

    dentin_full = molar.copy()
    dentin_full.apply_scale([0.85, 0.90, 0.85])

    pulp_shell, nerve, arteries, veins = build_pulp_cavity_and_triad(molar)
    pulp_hollow_cutter = pulp_shell.copy()
    pulp_hollow_cutter.apply_scale([0.86, 0.92, 0.86])

    enamel_shell = trimesh.boolean.difference([molar, dentin_full], engine="manifold")
    enamel_crown = trimesh.boolean.intersection([enamel_shell, crown_mask], engine="manifold")
    enamel = trimesh.boolean.difference([enamel_crown, cut_enamel], engine="manifold")
    make_pbr_mesh(enamel, rgba=[247, 244, 235, 255], roughness=0.18, alpha_mode="OPAQUE")

    cementum_roots = trimesh.boolean.intersection([enamel_shell, root_mask], engine="manifold")
    cementum = trimesh.boolean.difference([cementum_roots, cut_enamel], engine="manifold")
    make_pbr_mesh(cementum, rgba=[194, 204, 180, 255], roughness=0.42, alpha_mode="OPAQUE")

    dentin_hollowed = trimesh.boolean.difference([dentin_full, pulp_shell], engine="manifold")
    dentin = trimesh.boolean.difference([dentin_hollowed, cut_dentin], engine="manifold")
    make_pbr_mesh(dentin, rgba=[227, 195, 130, 255], roughness=0.35, alpha_mode="OPAQUE")

    pulp_open = trimesh.boolean.difference(
        [pulp_shell, pulp_hollow_cutter, cut_pulp_back], engine="manifold"
    )
    make_pbr_mesh(pulp_open, rgba=[168, 40, 59, 255], roughness=0.26, alpha_mode="OPAQUE")

    make_pbr_mesh(nerve, rgba=[245, 208, 118, 255], roughness=0.32, alpha_mode="OPAQUE")
    make_pbr_mesh(arteries, rgba=[220, 38, 38, 255], roughness=0.22, alpha_mode="OPAQUE")
    make_pbr_mesh(veins, rgba=[37, 99, 235, 255], roughness=0.24, alpha_mode="OPAQUE")

    gingiva = build_realistic_front_gum(molar)
    make_pbr_mesh(gingiva, rgba=[217, 107, 130, 255], roughness=0.32, alpha_mode="OPAQUE")

    top_y = float(enamel.bounds[1][1])
    blood_pool = trimesh.creation.cylinder(radius=0.14, height=0.05, sections=28)
    blood_pool.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [1, 0, 0]))
    blood_pool.apply_translation([0.0, top_y - 0.14, 0.0])
    make_pbr_mesh(blood_pool, rgba=[153, 27, 27, 255], roughness=0.12, alpha_mode="BLEND")

    pus_pool = trimesh.creation.icosphere(subdivisions=3, radius=0.13)
    pus_pool.vertices *= np.array([1.0, 0.55, 1.0])
    pus_pool.apply_translation([0.0, top_y - 0.22, 0.0])
    make_pbr_mesh(pus_pool, rgba=[250, 204, 21, 255], roughness=0.18, alpha_mode="BLEND")

    caries_nodules = build_caries_nodules(enamel, count=28, seed=42)

    scene = trimesh.Scene()
    scene.add_geometry(enamel, node_name="Enamel_Layer", geom_name="Enamel_Layer")
    scene.add_geometry(cementum, node_name="Cementum_Layer", geom_name="Cementum_Layer")
    scene.add_geometry(dentin, node_name="Dentin_Layer", geom_name="Dentin_Layer")
    scene.add_geometry(pulp_open, node_name="Pulp_Chamber", geom_name="Pulp_Chamber")
    scene.add_geometry(nerve, node_name="Nerve_Bundle", geom_name="Nerve_Bundle")
    scene.add_geometry(arteries, node_name="Pulp_Vessels", geom_name="Pulp_Vessels")
    scene.add_geometry(veins, node_name="Pulp_Veins", geom_name="Pulp_Veins")
    scene.add_geometry(gingiva, node_name="Gingiva_Collar", geom_name="Gingiva_Collar")
    scene.add_geometry(blood_pool, node_name="Blood_Pool", geom_name="Blood_Pool")
    scene.add_geometry(pus_pool, node_name="Pus_Pool", geom_name="Pus_Pool")
    for name, nodule in caries_nodules:
        scene.add_geometry(nodule, node_name=name, geom_name=name)

    glb_bytes = scene.export(file_type="glb")
    out_path.write_bytes(glb_bytes)
    print(f"Exported {out_path} ({len(glb_bytes):,} bytes) with {len(scene.geometry)} meshes.")


if __name__ == "__main__":
    main()
