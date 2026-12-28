// Crazy Cars Custom Builder — 54 Custom-Crafted 3D Vehicle Parts + 10 Presets
// Uses PlayCanvas procedural multi-mesh 3D assets with cached materials & animations.

(function () {
    'use strict';

    const CATEGORIES = [
        { id: 'core', name: 'Core & Body', icon: '🧱', color: '#4da6ff' },
        { id: 'shapes', name: 'Shapes & Slopes', icon: '📐', color: '#74b9ff' },
        { id: 'wheels', name: 'Wheels', icon: '🛞', color: '#ff9f43' },
        { id: 'sled', name: 'Sleds & Snow', icon: '🛷', color: '#70e1ff' },
        { id: 'plane', name: 'Planes & Aero', icon: '✈️', color: '#a29bfe' },
        { id: 'boat', name: 'Boats & Sea', icon: '🚤', color: '#00d2d3' },
        { id: 'rocket', name: 'Rockets & Jets', icon: '🚀', color: '#ff5252' },
        { id: 'alien', name: 'Alien Tech', icon: '🛸', color: '#2ecc71' },
        { id: 'weapon', name: 'Weapons', icon: '💥', color: '#feca57' },
        { id: 'random', name: 'Random Chaos', icon: '🦆', color: '#ff6bcb' }
    ];

    const PAINT_PALETTE = [
        '#e84118', '#ff6b35', '#fbc531', '#4cd137',
        '#00a8ff', '#273c75', '#9c88ff', '#e84393',
        '#f5f6fa', '#dcdde1', '#718093', '#2f3640',
        '#192a56', '#00d2d3', '#badc58', '#ffbe76'
    ];

    // Part definitions:
    // Local coordinate convention: -Z is forward, +Y is up, +X is right.
    // thrustDir: local direction force is applied to the vehicle when active.
    // fireDir: local direction projectiles shoot; recoil applies -fireDir * recoil!
    const PARTS = {
        // ==================== CORE & BODY ====================
        pilot_seat: {
            id: 'pilot_seat', name: 'Pilot Cockpit', cat: 'core', icon: '🪑',
            mass: 3.0, hp: 180, defaultColor: '#e84118', isCore: true, drag: 0.04,
            desc: 'Command seat with roll cage & dashboard. Required core block!'
        },
        crash_dummy_seat: {
            id: 'crash_dummy_seat', name: 'Crash Dummy Chair', cat: 'core', icon: '🪆',
            mass: 1.8, hp: 140, defaultColor: '#fbc531', isDummySeat: true,
            seatbelt: false, ejectForce: 26, drag: 0.04,
            desc: 'Ragdoll crash-test dummy in a chair! Flies out on hard crashes unless Attached in Edit Part [5]!'
        },
        chassis_block: {
            id: 'chassis_block', name: 'Clean Block', cat: 'core', icon: '🟦',
            mass: 1.2, hp: 90, defaultColor: '#00a8ff', drag: 0.04,
            desc: 'Solid smooth chassis block with no markings or designs.'
        },
        wedge_block: {
            id: 'wedge_block', name: 'Clean 45° Wedge', cat: 'core', icon: '📐',
            mass: 0.9, hp: 80, defaultColor: '#00a8ff', drag: 0.015, downforce: 0.25,
            desc: 'Smooth solid 45-degree wedge with no markings. Cuts air drag!'
        },
        half_slab: {
            id: 'half_slab', name: 'Clean Half Block', cat: 'core', icon: '➖',
            mass: 0.5, hp: 55, defaultColor: '#dcdde1', drag: 0.02,
            desc: 'Smooth solid half-height block for flat decks & sleek trim.'
        },

        // ==================== CLEAN SHAPES & SLOPES (NO DESIGNS!) ====================
        clean_block: {
            id: 'clean_block', name: 'Solid Cube', cat: 'shapes', icon: '⬜',
            mass: 1.0, hp: 90, defaultColor: '#f5f6fa', drag: 0.04,
            desc: 'Pure solid 1×1×1 cube with zero markings or stripes.'
        },
        clean_half_block: {
            id: 'clean_half_block', name: 'Half Slab', cat: 'shapes', icon: '▬',
            mass: 0.5, hp: 60, defaultColor: '#f5f6fa', drag: 0.02,
            desc: 'Clean solid 1×0.5×1 half block for hoods, roofs & floors.'
        },
        clean_quarter_plate: {
            id: 'clean_quarter_plate', name: 'Thin Panel', cat: 'shapes', icon: '━',
            mass: 0.25, hp: 45, defaultColor: '#f5f6fa', drag: 0.012,
            desc: 'Ultra-thin 1×0.2×1 solid body panel for sleek bodywork.'
        },
        clean_wedge: {
            id: 'clean_wedge', name: '45° Wedge', cat: 'shapes', icon: '📐',
            mass: 0.75, hp: 80, defaultColor: '#f5f6fa', drag: 0.015, downforce: 0.2,
            desc: 'True smooth triangular 45° wedge with no markings.'
        },
        clean_slope_2: {
            id: 'clean_slope_2', name: 'Long Slope (2×1)', cat: 'shapes', icon: '◣',
            mass: 1.1, hp: 95, defaultColor: '#f5f6fa', drag: 0.01, downforce: 0.35,
            desc: 'Sleek 2-block-long 26° car hood & windshield slope.'
        },
        clean_slope_3: {
            id: 'clean_slope_3', name: 'Aero Slope (3×1)', cat: 'shapes', icon: '🏎️',
            mass: 1.4, hp: 110, defaultColor: '#f5f6fa', drag: 0.008, downforce: 0.5,
            desc: 'Ultra-sleek 3-block-long 18° supercar nose & fastback slope.'
        },
        clean_slope_low: {
            id: 'clean_slope_low', name: 'Half Wedge', cat: 'shapes', icon: '◢',
            mass: 0.45, hp: 55, defaultColor: '#f5f6fa', drag: 0.012, downforce: 0.15,
            desc: 'Low-profile 1×0.5×1 gentle ramp for splitters & spoilers.'
        },
        clean_wedge_corner: {
            id: 'clean_wedge_corner', name: 'Outer Corner Wedge', cat: 'shapes', icon: '🔺',
            mass: 0.55, hp: 70, defaultColor: '#f5f6fa', drag: 0.012,
            desc: 'Smooth outer triangular corner to cleanly join two 45° wedges.'
        },
        clean_inner_corner: {
            id: 'clean_inner_corner', name: 'Inner Corner Wedge', cat: 'shapes', icon: '🔻',
            mass: 0.85, hp: 85, defaultColor: '#f5f6fa', drag: 0.018,
            desc: 'Smooth concave corner block that bridges inside wedge joints.'
        },
        clean_bevel_corner: {
            id: 'clean_bevel_corner', name: 'Vertical Corner', cat: 'shapes', icon: '◤',
            mass: 0.6, hp: 75, defaultColor: '#f5f6fa', drag: 0.015,
            desc: 'Vertical 45° diagonal bevel for tapered noses & angled sides.'
        },
        clean_pyramid: {
            id: 'clean_pyramid', name: 'Solid Pyramid', cat: 'shapes', icon: '▲',
            mass: 0.55, hp: 70, defaultColor: '#f5f6fa', drag: 0.012,
            desc: 'Clean 4-sided pointed pyramid for sleek nose tips & spikes.'
        },
        clean_cylinder: {
            id: 'clean_cylinder', name: 'Smooth Cylinder', cat: 'shapes', icon: '🛢️',
            mass: 0.8, hp: 85, defaultColor: '#f5f6fa', drag: 0.02,
            desc: 'Clean solid round cylinder for fuselages, pipes & bumpers.'
        },
        clean_half_cyl: {
            id: 'clean_half_cyl', name: 'Rounded Edge', cat: 'shapes', icon: '🌓',
            mass: 0.55, hp: 70, defaultColor: '#f5f6fa', drag: 0.015,
            desc: 'Smooth curved half-cylinder for rounded fenders & roof edges.'
        },
        clean_sphere: {
            id: 'clean_sphere', name: 'Smooth Sphere', cat: 'shapes', icon: '⚪',
            mass: 0.7, hp: 75, defaultColor: '#f5f6fa', drag: 0.015,
            desc: 'Clean solid sphere for domes, turrets & rounded noses.'
        },
        clean_cone: {
            id: 'clean_cone', name: 'Smooth Cone', cat: 'shapes', icon: '🗼',
            mass: 0.5, hp: 65, defaultColor: '#f5f6fa', drag: 0.01,
            desc: 'Clean smooth nose cone for rockets, jets & race cars.'
        },
        clean_beam: {
            id: 'clean_beam', name: 'Clean Strut / Rod', cat: 'shapes', icon: '│',
            mass: 0.3, hp: 65, defaultColor: '#f5f6fa', drag: 0.008,
            desc: 'Slim 0.28×1×0.28 solid pillar for roll cages, struts & frames.'
        },
        armored_block: {
            id: 'armored_block', name: 'Titanium Armor', cat: 'core', icon: '🛡️',
            mass: 3.5, hp: 320, defaultColor: '#2f3640', drag: 0.05,
            desc: 'Heavy blast-proof armor plating. Absorbs crashes & PvP blasts.'
        },
        glass_canopy: {
            id: 'glass_canopy', name: 'Bubble Canopy', cat: 'core', icon: '🫧',
            mass: 0.6, hp: 60, defaultColor: '#00d2d3', drag: 0.01,
            desc: 'Streamlined tinted jet/car cockpit dome.'
        },
        bumper_ram: {
            id: 'bumper_ram', name: 'Spiked Smash Ram', cat: 'core', icon: '🔱',
            mass: 2.8, hp: 260, defaultColor: '#718093', ramDamage: 85, drag: 0.03,
            desc: 'Brutal spiked wedge that tears enemy blocks off on impact!'
        },
        spoiler_wing: {
            id: 'spoiler_wing', name: 'GT Downforce Wing', cat: 'core', icon: '🏎️',
            mass: 0.8, hp: 70, defaultColor: '#e84118', downforce: 2.2, gripBonus: 0.35, drag: 0.02,
            desc: 'Huge arcade downforce & high-speed cornering grip.'
        },
        gyro_stabilizer: {
            id: 'gyro_stabilizer', name: 'Arcade Gyro Core', cat: 'core', icon: '🧭',
            mass: 1.5, hp: 130, defaultColor: '#fbc531', gyroPower: 1.8, drag: 0.03,
            desc: 'Spinning flywheel that stabilizes cars, planes, boats & wild contraptions.'
        },

        // ==================== WHEELS ====================
        arcade_wheel: {
            id: 'arcade_wheel', name: 'Arcade Sport Wheel', cat: 'wheels', icon: '🛞',
            mass: 1.4, hp: 95, defaultColor: '#2f3640', wheel: true,
            wheelPower: 38, wheelGrip: 1.15, wheelRadius: 0.56, maxWheelSpeed: 135,
            desc: 'Classic Crazy Cars snappy arcade grip & speed-scaled turning.'
        },
        monster_wheel: {
            id: 'monster_wheel', name: 'Monster Truck Tire', cat: 'wheels', icon: '🚜',
            mass: 2.4, hp: 160, defaultColor: '#ff6b35', wheel: true,
            wheelPower: 48, wheelGrip: 1.25, wheelRadius: 0.82, maxWheelSpeed: 115,
            desc: 'Oversized off-road crusher with big ground clearance.'
        },
        racing_slick: {
            id: 'racing_slick', name: 'Hyper F1 Slick', cat: 'wheels', icon: '🏁',
            mass: 1.1, hp: 80, defaultColor: '#e84118', wheel: true,
            wheelPower: 65, wheelGrip: 1.45, wheelRadius: 0.50, maxWheelSpeed: 210,
            desc: 'Ridiculous acceleration & razor-sharp high-speed arcade turning!'
        },
        omni_hover_wheel: {
            id: 'omni_hover_wheel', name: 'Omni-Drift Roller', cat: 'wheels', icon: '💠',
            mass: 1.2, hp: 95, defaultColor: '#00d2d3', wheel: true,
            wheelPower: 45, wheelGrip: 0.55, wheelRadius: 0.54, maxWheelSpeed: 160, driftBonus: 1.6,
            desc: 'Glowing angled drift rollers for smooth buttery 360 powerslides.'
        },
        tank_tread: {
            id: 'tank_tread', name: 'Armored Tank Tread', cat: 'wheels', icon: '⛓️',
            mass: 3.2, hp: 250, defaultColor: '#4cd137', wheel: true,
            wheelPower: 55, wheelGrip: 1.5, wheelRadius: 0.55, maxWheelSpeed: 105,
            desc: 'Ultra-tough dual-bogie tread pod. High torque & blast resistant.'
        },

        // ==================== SLEDS & WINTER ====================
        sled_runner: {
            id: 'sled_runner', name: 'Wooden Sled Runner', cat: 'sled', icon: '🛷',
            mass: 0.7, hp: 85, defaultColor: '#ff6b35', sled: true,
            sledGlide: 1.2, sledDrive: 24, sledGrip: 0.42,
            desc: 'Curved classic ski runner. Glides effortlessly on snow, grass & road!'
        },
        ice_blade: {
            id: 'ice_blade', name: 'Razor Ice Blade', cat: 'sled', icon: '⛸️',
            mass: 0.8, hp: 100, defaultColor: '#dcdde1', sled: true,
            sledGlide: 1.9, sledDrive: 32, sledGrip: 0.72,
            desc: 'Mirror-chrome racing skate. Insane low-friction speed on ice & snow!'
        },
        snow_plow: {
            id: 'snow_plow', name: 'V-Steel Snow Plow', cat: 'sled', icon: '🚧',
            mass: 2.5, hp: 210, defaultColor: '#fbc531', ramDamage: 65, scoopForce: 1.8, drag: 0.03,
            desc: 'Scoops obstacles, snowballs & rival cars high into the air!'
        },
        santa_sleigh_rail: {
            id: 'santa_sleigh_rail', name: 'Festive Sleigh Rail', cat: 'sled', icon: '🎅',
            mass: 0.6, hp: 80, defaultColor: '#e84118', sled: true,
            sledGlide: 1.35, sledDrive: 22, sledGrip: 0.5, festive: true,
            desc: 'Ornate golden-trimmed sleigh side with glowing lantern & sleigh bells.'
        },
        reindeer_thruster: {
            id: 'reindeer_thruster', name: 'Turbo Robo-Reindeer', cat: 'sled', icon: '🦌',
            mass: 1.0, hp: 90, defaultColor: '#c27c38',
            thruster: true, thrustMode: 'boost', thrustPower: 68, thrustDir: [0, 0, -1],
            liftBonus: 12, flameColor: '#ff4757',
            desc: 'Cyber-reindeer with glowing red nose! Pulls sleds forward AND lifts into the sky!'
        },

        // ==================== PLANES & AERO ====================
        wing_panel: {
            id: 'wing_panel', name: 'Aero Wing Panel', cat: 'plane', icon: '🪽',
            mass: 0.6, hp: 65, defaultColor: '#f5f6fa', wing: true,
            wingLift: 2.8, wingArea: 1.4, drag: 0.015,
            desc: 'Wide cambered wing. Generates smooth lift as you accelerate!'
        },
        delta_wing: {
            id: 'delta_wing', name: 'Supersonic Delta Wing', cat: 'plane', icon: '🔺',
            mass: 0.8, hp: 85, defaultColor: '#718093', wing: true,
            wingLift: 3.4, wingArea: 1.7, drag: 0.01,
            desc: 'Swept jet wing built for Mach-speed aerobatics & stability.'
        },
        tail_fin: {
            id: 'tail_fin', name: 'Vertical Tail Fin', cat: 'plane', icon: '🦈',
            mass: 0.5, hp: 65, defaultColor: '#e84118', tailFin: true,
            yawStability: 1.6, drag: 0.012,
            desc: 'Aerodynamic vertical rudder that keeps planes flying arrow-straight.'
        },
        control_flap: {
            id: 'control_flap', name: 'Aero Control Flap', cat: 'plane', icon: '🎚️',
            mass: 0.45, hp: 55, defaultColor: '#fbc531', wing: true,
            wingLift: 1.2, controlAuthority: 1.8, drag: 0.012,
            desc: 'High-authority elevon for snappy loops, climbs, and barrel rolls.'
        },
        propeller_engine: {
            id: 'propeller_engine', name: 'Nose Propeller', cat: 'plane', icon: '🌀',
            mass: 1.2, hp: 85, defaultColor: '#e84118',
            thruster: true, thrustMode: 'throttle', thrustPower: 52, thrustDir: [0, 0, -1],
            spinAxis: 'z',
            desc: 'Classic spinning 3-blade aircraft prop powered by normal Throttle!'
        },
        helicopter_rotor: {
            id: 'helicopter_rotor', name: 'Helicopter Rotor', cat: 'plane', icon: '🚁',
            mass: 1.8, hp: 90, defaultColor: '#2f3640',
            rotor: true, rotorLift: 65, thrustDir: [0, 1, 0], spinAxis: 'y',
            desc: 'Giant overhead blades! Hold Pitch Up (E/I) or Boost for vertical VTOL takeoff!'
        },
        hot_air_balloon: {
            id: 'hot_air_balloon', name: 'Helium Blimp Pod', cat: 'plane', icon: '🎈',
            mass: 0.3, hp: 40, defaultColor: '#ff6b35',
            balloonLift: 24, drag: 0.06,
            desc: 'Tethered helium balloon that constantly pulls your craft skyward!'
        },

        // ==================== BOATS & SEA ====================
        boat_hull: {
            id: 'boat_hull', name: 'V-Hull Boat Block', cat: 'boat', icon: '⛵',
            mass: 1.0, hp: 110, defaultColor: '#f5f6fa',
            buoyancy: 42, waterDragReduction: 0.35, drag: 0.02,
            desc: 'Buoyant fiberglass boat hull. Slices waves and floats heavy builds.'
        },
        pontoon_float: {
            id: 'pontoon_float', name: 'Mega Float Pontoon', cat: 'boat', icon: '🛟',
            mass: 0.5, hp: 75, defaultColor: '#ff6b35',
            buoyancy: 68, drag: 0.03,
            desc: 'Ultra-buoyant inflatable tube. Can float an entire armored tank!'
        },
        hydrofoil_wing: {
            id: 'hydrofoil_wing', name: 'Submerged Hydrofoil', cat: 'boat', icon: '🌊',
            mass: 0.7, hp: 85, defaultColor: '#00d2d3',
            buoyancy: 18, hydrofoilLift: 3.5, waterDragReduction: 0.55,
            desc: 'Underwater lifting foil — rises above the water for 300+ km/h boat speeds!'
        },
        outboard_motor: {
            id: 'outboard_motor', name: 'Outboard Boat Motor', cat: 'boat', icon: '🚤',
            mass: 1.3, hp: 90, defaultColor: '#273c75',
            thruster: true, thrustMode: 'water', thrustPower: 95, thrustDir: [0, 0, -1],
            spinAxis: 'z',
            desc: 'High-torque marine propeller! Blasts forward in water on Throttle.'
        },
        paddle_wheel: {
            id: 'paddle_wheel', name: 'Steamboat Paddle', cat: 'boat', icon: '🎡',
            mass: 1.5, hp: 100, defaultColor: '#c27c38',
            wheel: true, wheelPower: 34, wheelGrip: 0.9, wheelRadius: 0.65, maxWheelSpeed: 95,
            thruster: true, thrustMode: 'water', thrustPower: 65, thrustDir: [0, 0, -1],
            buoyancy: 22, spinAxis: 'x',
            desc: 'Amphibious riverboat wheel — drives on land AND paddles through water!'
        },
        sail_mast: {
            id: 'sail_mast', name: 'Pirate Wind Sail', cat: 'boat', icon: '🏴‍☠️',
            mass: 0.8, hp: 70, defaultColor: '#f5f6fa',
            sailPower: 32, thrustDir: [0, 0, -1], buoyancy: 10, drag: 0.01,
            desc: 'Catches endless arcade tailwind for free forward boost on sea or land!'
        },

        // ==================== ROCKETS & JETS ====================
        jet_turbine: {
            id: 'jet_turbine', name: 'Afterburner Jet', cat: 'rocket', icon: '✈️',
            mass: 1.4, hp: 95, defaultColor: '#718093',
            thruster: true, thrustMode: 'boost', thrustPower: 95, thrustDir: [0, 0, -1],
            flameColor: '#00d2d3',
            desc: 'Sustained turbojet engine with blue plasma afterburner flame.'
        },
        rocket_booster: {
            id: 'rocket_booster', name: 'Solid Rocket Booster', cat: 'rocket', icon: '🚀',
            mass: 1.6, hp: 100, defaultColor: '#f5f6fa',
            thruster: true, thrustMode: 'boost', thrustPower: 145, thrustDir: [0, 0, -1],
            flameColor: '#ff9f43',
            desc: 'Classic red-and-white booster rocket. Huge explosive acceleration!'
        },
        super_rocket: {
            id: 'super_rocket', name: 'MEGA Saturn Thruster', cat: 'rocket', icon: '☄️',
            mass: 2.2, hp: 120, defaultColor: '#e84118',
            thruster: true, thrustMode: 'boost', thrustPower: 260, thrustDir: [0, 0, -1],
            flameColor: '#ff5252',
            desc: 'Triple-bell orbital engine! Stack a few to break 1,500+ km/h!'
        },
        hover_thruster: {
            id: 'hover_thruster', name: 'VTOL Hover Jet', cat: 'rocket', icon: '⬇️',
            mass: 1.1, hp: 90, defaultColor: '#00a8ff',
            hoverJet: true, hoverHeight: 3.4, hoverPower: 62, thrustDir: [0, 1, 0],
            flameColor: '#00d2d3',
            desc: 'Auto-cushioned hover thruster! Skims smoothly over land, ramps & oceans!'
        },
        spring_jumper: {
            id: 'spring_jumper', name: 'Mega Jump Piston', cat: 'rocket', icon: '🦘',
            mass: 1.2, hp: 110, defaultColor: '#fbc531',
            jumper: true, jumpImpulse: 44, thrustDir: [0, 1, 0], cooldown: 1.2,
            desc: 'Press Space/Special to spring-launch your entire craft sky-high!'
        },
        fan_blower: {
            id: 'fan_blower', name: 'Ducted Fan Blower', cat: 'rocket', icon: '🌬️',
            mass: 0.9, hp: 75, defaultColor: '#fbc531',
            thruster: true, thrustMode: 'throttle', thrustPower: 46, thrustDir: [0, 0, -1],
            spinAxis: 'z',
            desc: 'Giant industrial fan — smooth electric thrust on Throttle anywhere!'
        },
        firework_pack: {
            id: 'firework_pack', name: 'Firework Bundle', cat: 'rocket', icon: '🎆',
            mass: 0.8, hp: 50, defaultColor: '#e84393',
            thruster: true, thrustMode: 'boost', thrustPower: 175, thrustDir: [0, 0, -1],
            chaoticWobble: 1.4, flameColor: '#ff6bcb',
            desc: 'Chaotic sparkling bottle-rocket bundle! Wild burst speed + rainbow sparks!'
        },

        // ==================== ALIEN TECH ====================
        alien_antigrav: {
            id: 'alien_antigrav', name: 'Alien Anti-Grav Core', cat: 'alien', icon: '🟢',
            mass: 0.8, hp: 130, defaultColor: '#2ecc71',
            antiGrav: 0.55, hoverPower: 26,
            desc: 'Levitating emerald crystal cancels gravity. Stack 2+ for zero-G UFO flight!'
        },
        alien_ufo_disc: {
            id: 'alien_ufo_disc', name: 'UFO Saucer Rim', cat: 'alien', icon: '🛸',
            mass: 0.7, hp: 120, defaultColor: '#718093',
            wing: true, wingLift: 2.2, buoyancy: 25, antiGrav: 0.12, drag: 0.008,
            desc: 'Iridescent alien saucer hull. Floats, glides & pulses with cyan lights.'
        },
        alien_warp_drive: {
            id: 'alien_warp_drive', name: 'Plasma Warp Drive', cat: 'alien', icon: '🌌',
            mass: 1.3, hp: 140, defaultColor: '#9c88ff',
            thruster: true, thrustMode: 'boost', thrustPower: 310, thrustDir: [0, 0, -1],
            flameColor: '#a29bfe',
            desc: 'Hyper-dimensional torus thruster. Absurd instant cosmic acceleration!'
        },
        alien_abductor: {
            id: 'alien_abductor', name: 'Tractor Beam Cone', cat: 'alien', icon: '👽',
            mass: 1.1, hp: 110, defaultColor: '#2ecc71',
            tractorBeam: true, beamForce: 65,
            desc: 'Press Special (G/L) to emit a green UFO ray that flings rivals & props!'
        },
        alien_plasma_cannon: {
            id: 'alien_plasma_cannon', name: 'Alien Plasma Blaster', cat: 'alien', icon: '⚡',
            mass: 1.2, hp: 110, defaultColor: '#2ecc71',
            weapon: true, fireDir: [0, 0, -1], fireRate: 3.5, projSpeed: 170,
            damage: 38, blastRadius: 3.2, recoil: 26, projColor: '#2ecc71', projScale: 0.45,
            desc: 'Rapid alien plasma bolts with punchy emerald blast & propulsion recoil!'
        },

        // ==================== WEAPONS (ALL HAVE RECOIL!) ====================
        minigun: {
            id: 'minigun', name: 'Gatling Minigun', cat: 'weapon', icon: '🔫',
            mass: 1.4, hp: 100, defaultColor: '#fbc531',
            weapon: true, fireDir: [0, 0, -1], fireRate: 14, projSpeed: 210,
            damage: 14, blastRadius: 0.8, recoil: 11.5, projColor: '#ffd32a', projScale: 0.22,
            spinAxis: 'z',
            desc: '6-barrel rotary hailstorm! Mount backward for continuous bullet propulsion!'
        },
        tank_cannon: {
            id: 'tank_cannon', name: 'Heavy Tank Cannon', cat: 'weapon', icon: '💣',
            mass: 2.4, hp: 170, defaultColor: '#2f3640',
            weapon: true, fireDir: [0, 0, -1], fireRate: 0.9, projSpeed: 145,
            damage: 115, blastRadius: 5.5, recoil: 92, projColor: '#ff6b35', projScale: 0.55,
            desc: 'Explosive artillery shell with MASSIVE cannon-kick recoil!'
        },
        rocket_launcher: {
            id: 'rocket_launcher', name: 'Quad Missile Pod', cat: 'weapon', icon: '🎯',
            mass: 1.8, hp: 110, defaultColor: '#4cd137',
            weapon: true, fireDir: [0, 0, -1], fireRate: 2.2, projSpeed: 135,
            damage: 78, blastRadius: 5.0, recoil: 48, projColor: '#ff5252', projScale: 0.42,
            desc: '4-tube salvo launcher! Huge fiery explosions + crisp recoil boost!'
        },
        railgun: {
            id: 'railgun', name: 'Hyper-Coil Railgun', cat: 'weapon', icon: '⚡',
            mass: 2.2, hp: 130, defaultColor: '#00a8ff',
            weapon: true, fireDir: [0, 0, -1], fireRate: 0.75, projSpeed: 360,
            damage: 155, blastRadius: 4.0, recoil: 145, projColor: '#00f2ff', projScale: 0.35, isBeam: true,
            desc: 'Supersonic EM slug! Tears through armor & launches YOU backward at Mach 1!'
        },
        confetti_cannon: {
            id: 'confetti_cannon', name: 'Party Confetti Mortar', cat: 'weapon', icon: '🎉',
            mass: 1.0, hp: 85, defaultColor: '#e84393',
            weapon: true, fireDir: [0, 0, -1], fireRate: 2.6, projSpeed: 95,
            damage: 25, blastRadius: 4.5, recoil: 58, projColor: '#ff6bcb', projScale: 0.5, isConfetti: true,
            desc: 'Blasts rainbow shockwaves & confetti with absurd bouncy recoil!'
        },
        potato_cannon: {
            id: 'potato_cannon', name: 'Mega Spud Cannon', cat: 'weapon', icon: '🥔',
            mass: 1.1, hp: 90, defaultColor: '#ff9f43',
            weapon: true, fireDir: [0, 0, -1], fireRate: 2.0, projSpeed: 115,
            damage: 52, blastRadius: 3.0, recoil: 62, projColor: '#d38b3b', projScale: 0.55, isSpud: true,
            desc: 'PVC air cannon firing supersonic giant potatoes with hilarious recoil!'
        },

        // ==================== RANDOM CHAOS ====================
        toilet_thruster: {
            id: 'toilet_thruster', name: 'Turbo Porcelain Toilet', cat: 'random', icon: '🚽',
            mass: 1.2, hp: 95, defaultColor: '#f5f6fa',
            thruster: true, thrustMode: 'boost', thrustPower: 165, thrustDir: [0, 0, -1],
            buoyancy: 25, flameColor: '#00a8ff',
            desc: 'A glossy porcelain throne with a supersonic hydro-jet flush thruster!'
        },
        rubber_duck: {
            id: 'rubber_duck', name: 'Lucky Giant Duck', cat: 'random', icon: '🦆',
            mass: 0.4, hp: 120, defaultColor: '#fbc531',
            buoyancy: 65, wing: true, wingLift: 1.5, squeaky: true,
            desc: 'Unsinkable rubber ducky. Floats like crazy, glides & squeaks!'
        },
        shopping_cart_cage: {
            id: 'shopping_cart_cage', name: 'Shopping Cart Basket', cat: 'random', icon: '🛒',
            mass: 0.35, hp: 70, defaultColor: '#dcdde1', drag: 0.015,
            desc: 'Featherlight chrome wire basket. Zero weight, pure chaotic vibes.'
        },
        spring_boxing_glove: {
            id: 'spring_boxing_glove', name: 'Spring Boxing Glove', cat: 'random', icon: '🥊',
            mass: 1.3, hp: 120, defaultColor: '#e84118',
            weapon: true, fireDir: [0, 0, -1], fireRate: 1.6, projSpeed: 85,
            damage: 85, blastRadius: 3.5, recoil: 75, projColor: '#e84118', projScale: 0.62, isPunch: true,
            desc: 'Launches giant spring-loaded punches with massive knockback & recoil!'
        },
        tnt_barrel: {
            id: 'tnt_barrel', name: 'Volatile TNT Cluster', cat: 'random', icon: '🧨',
            mass: 1.0, hp: 35, defaultColor: '#e84118',
            weapon: true, fireDir: [0, 0, -1], fireRate: 0.6, projSpeed: 70,
            damage: 165, blastRadius: 8.5, recoil: 130, projColor: '#ff3838', projScale: 0.65, explosive: true,
            desc: 'Lobs volatile TNT barrels with huge recoil! Also explodes if broken!'
        },
        disco_ball: {
            id: 'disco_ball', name: 'Groovy Disco Ball', cat: 'random', icon: '🪩',
            mass: 0.7, hp: 90, defaultColor: '#dcdde1',
            spinAxis: 'y', antiGrav: 0.18, gyroPower: 0.9, disco: true,
            desc: 'Spinning rainbow mirror sphere! Adds anti-grav funk & gyro balance.'
        },
        cheese_wedge: {
            id: 'cheese_wedge', name: 'Giant Swiss Cheese', cat: 'random', icon: '🧀',
            mass: 0.6, hp: 75, defaultColor: '#fbc531',
            buoyancy: 32, wing: true, wingLift: 1.1, drag: 0.018,
            desc: 'Aerodynamic wedge of fine Swiss cheese. Floats and glides!'
        },
        banana_thruster: {
            id: 'banana_thruster', name: 'Supersonic Banana', cat: 'random', icon: '🍌',
            mass: 0.6, hp: 70, defaultColor: '#fbc531',
            thruster: true, thrustMode: 'boost', thrustPower: 135, thrustDir: [0, 0, -1],
            sled: true, sledGlide: 1.5, sledDrive: 18, flameColor: '#fbc531',
            desc: 'Slippery potassium rocket! Slides like a banana peel AND blasts like a jet!'
        }
    };

    // ==================== MATERIAL CACHE ====================
    const matCache = new Map();
    function getMat(colorHex, opts = {}) {
        const key = `${colorHex}_${opts.metal || 0}_${opts.gloss || 0.45}_${opts.emissive || ''}_${opts.opacity ?? 1}_${opts.emissiveIntensity || 1}`;
        if (matCache.has(key)) return matCache.get(key);
        const m = new pc.StandardMaterial();
        const c = new pc.Color().fromString(colorHex);
        m.diffuse = c;
        m.useMetalness = true;
        m.metalness = opts.metal ?? 0.12;
        m.gloss = opts.gloss ?? 0.45;
        if (opts.emissive) {
            m.emissive = new pc.Color().fromString(opts.emissive);
            m.emissiveIntensity = opts.emissiveIntensity ?? 1.6;
        }
        if (opts.opacity !== undefined && opts.opacity < 1) {
            m.opacity = opts.opacity;
            m.blendType = pc.BLEND_NORMAL;
            m.depthWrite = false;
        }
        m.update();
        matCache.set(key, m);
        return m;
    }

    // ==================== CUSTOM CLEAN TRIANGULAR SHAPE MESHES ====================
    const shapeMeshCache = new Map();

    function createTriMesh(triList) {
        const app = pc.Application.getApplication();
        if (!app || !app.graphicsDevice) return null;
        const pos = new Float32Array(triList.length * 9);
        const norm = new Float32Array(triList.length * 9);
        for (let i = 0; i < triList.length; i++) {
            const [a, b, c] = triList[i];
            const base = i * 9;
            pos[base] = a[0]; pos[base + 1] = a[1]; pos[base + 2] = a[2];
            pos[base + 3] = b[0]; pos[base + 4] = b[1]; pos[base + 5] = b[2];
            pos[base + 6] = c[0]; pos[base + 7] = c[1]; pos[base + 8] = c[2];
            const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
            const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
            let nx = aby * acz - abz * acy;
            let ny = abz * acx - abx * acz;
            let nz = abx * acy - aby * acx;
            const l = Math.hypot(nx, ny, nz) || 1;
            nx /= l; ny /= l; nz /= l;
            norm[base] = norm[base + 3] = norm[base + 6] = nx;
            norm[base + 1] = norm[base + 4] = norm[base + 7] = ny;
            norm[base + 2] = norm[base + 5] = norm[base + 8] = nz;
        }
        return pc.createMesh(app.graphicsDevice, pos, { normals: norm });
    }

    function quad(a, b, c, d) { return [[a, b, c], [a, c, d]]; }

    function getCleanShapeMesh(shapeKey) {
        if (shapeMeshCache.has(shapeKey)) return shapeMeshCache.get(shapeKey);
        const H = 0.5;
        let tris = [];

        if (shapeKey === 'wedge' || shapeKey === 'slope_low' || shapeKey === 'slope_2' || shapeKey === 'slope_3') {
            // Forward is -Z (low edge), rear is +Z (tall edge)
            const hTop = shapeKey === 'slope_low' ? 0.0 : H;
            const zFront = shapeKey === 'slope_3' ? -2.5 : (shapeKey === 'slope_2' ? -1.5 : -H);
            const zBack = H;
            const blf = [-H, -H, zFront], brf = [H, -H, zFront];
            const blb = [-H, -H, zBack],  brb = [H, -H, zBack];
            const tlb = [-H, hTop, zBack], trb = [H, hTop, zBack];
            tris = [
                ...quad(blb, brb, brf, blf), // bottom (-Y)
                ...quad(blb, tlb, trb, brb), // back (+Z)
                ...quad(blf, brf, trb, tlb), // sloped face (up & forward)
                [blf, tlb, blb],             // left (-X)
                [brf, brb, trb]              // right (+X)
            ];
        } else if (shapeKey === 'wedge_corner') {
            // Outer corner wedge: tall vertex at (+H, +H, +H), slopes down to -X and -Z
            const blf = [-H, -H, -H], brf = [H, -H, -H];
            const blb = [-H, -H, H],  brb = [H, -H, H];
            const top = [H, H, H];
            tris = [
                ...quad(blb, brb, brf, blf), // bottom
                [brf, brb, top],             // right (+X)
                [blb, top, brb],             // back (+Z)
                [blf, brf, top],             // front-left slope
                [blf, top, blb]              // left slope
            ];
        } else if (shapeKey === 'inner_corner') {
            // Concave inner corner: 3 tall vertices (tlb, trb, trf) and 1 low front-left corner (blf)
            const blf = [-H, -H, -H], brf = [H, -H, -H];
            const blb = [-H, -H, H],  brb = [H, -H, H];
            const tlb = [-H, H, H],   trb = [H, H, H], trf = [H, H, -H];
            tris = [
                ...quad(blb, brb, brf, blf), // bottom
                ...quad(blb, tlb, trb, brb), // back (+Z)
                ...quad(brf, brb, trb, trf), // right (+X)
                [tlb, trf, trb],             // top triangle
                [blf, brf, trf],             // front triangle
                [blf, tlb, blb],             // left triangle
                [blf, trf, tlb]              // inner diagonal slope
            ];
        } else if (shapeKey === 'bevel_corner') {
            // Vertical 45-degree triangular prism (flat back +Z, flat right +X, diagonal front-left)
            const blb = [-H, -H, H], brb = [H, -H, H], brf = [H, -H, -H];
            const tlb = [-H, H, H],  trb = [H, H, H],  trf = [H, H, -H];
            tris = [
                [blb, brb, brf],             // bottom
                [tlb, trf, trb],             // top
                ...quad(blb, tlb, trb, brb), // back (+Z)
                ...quad(brf, brb, trb, trf), // right (+X)
                ...quad(blb, brf, trf, tlb)  // diagonal face
            ];
        } else if (shapeKey === 'pyramid') {
            const blf = [-H, -H, -H], brf = [H, -H, -H];
            const blb = [-H, -H, H],  brb = [H, -H, H];
            const apex = [0, H, 0];
            tris = [
                ...quad(blb, brb, brf, blf),
                [blf, brf, apex],
                [brf, brb, apex],
                [brb, blb, apex],
                [blb, blf, apex]
            ];
        } else if (shapeKey === 'half_cyl') {
            // Rounded half-cylinder running along Z, flat bottom at Y=-H, arched up to Y=+H
            const segs = 12;
            for (let i = 0; i < segs; i++) {
                const a0 = (i / segs) * Math.PI;
                const a1 = ((i + 1) / segs) * Math.PI;
                const x0 = Math.cos(a0) * H, y0 = -H + Math.sin(a0) * 1.0;
                const x1 = Math.cos(a1) * H, y1 = -H + Math.sin(a1) * 1.0;
                // Curved skin
                tris.push(...quad([x0, y0, -H], [x0, y0, H], [x1, y1, H], [x1, y1, -H]));
                // Front cap (-Z)
                tris.push([[0, -H, -H], [x1, y1, -H], [x0, y0, -H]]);
                // Back cap (+Z)
                tris.push([[0, -H, H], [x0, y0, H], [x1, y1, H]]);
            }
            tris.push(...quad([-H, -H, H], [H, -H, H], [H, -H, -H], [-H, -H, -H]));
        }

        const mesh = createTriMesh(tris);
        if (mesh) shapeMeshCache.set(shapeKey, mesh);
        return mesh;
    }

    function addCustomShape(parent, shapeKey, pos, scale, rot, colorHex, matOpts) {
        const mesh = getCleanShapeMesh(shapeKey);
        if (!mesh) return addPrim(parent, 'box', pos, scale, rot, colorHex, matOpts, shapeKey);
        const e = new pc.Entity(shapeKey);
        const mat = getMat(colorHex, matOpts);
        const mi = new pc.MeshInstance(mesh, mat);
        e.addComponent('render', { meshInstances: [mi], castShadows: true, receiveShadows: true });
        if (pos) e.setLocalPosition(pos[0], pos[1], pos[2]);
        if (scale) e.setLocalScale(scale[0], scale[1], scale[2]);
        if (rot) e.setLocalEulerAngles(rot[0], rot[1], rot[2]);
        parent.addChild(e);
        return e;
    }

    // Helper to add a primitive sub-mesh cleanly
    function addPrim(parent, type, pos, scale, rot, colorHex, matOpts, name) {
        const e = new pc.Entity(name || type);
        e.addComponent('render', { type, castShadows: true, receiveShadows: true });
        const mat = getMat(colorHex, matOpts);
        e.render.meshInstances.forEach(mi => { mi.material = mat; });
        if (pos) e.setLocalPosition(pos[0], pos[1], pos[2]);
        if (scale) e.setLocalScale(scale[0], scale[1], scale[2]);
        if (rot) e.setLocalEulerAngles(rot[0], rot[1], rot[2]);
        parent.addChild(e);
        return e;
    }

    // Build custom detailed multi-mesh 3D PlayCanvas entity for any part!
    function buildPartVisual(partId, colorHex, isGhost) {
        const def = PARTS[partId] || PARTS.chassis_block;
        const col = colorHex || def.defaultColor;
        const root = new pc.Entity('part_' + partId);
        const animParts = { spinners: [], wheels: [], flames: [], glows: [], dummy: null };
        const dark = '#242933';
        const chrome = '#cfd8dc';
        const gold = '#fbc531';
        const rubber = '#1a1d24';
        const wood = '#b56c35';

        const M = (c, o = {}) => isGhost ? { ...o, opacity: 0.48 } : o;

        switch (partId) {
            case 'pilot_seat': {
                // Base pan
                addPrim(root, 'box', [0, -0.38, 0], [0.96, 0.24, 0.96], null, col, M(col, { metal: 0.25 }));
                // Seat back + cushion
                addPrim(root, 'box', [0, -0.18, 0.08], [0.68, 0.16, 0.56], null, dark, M(dark));
                addPrim(root, 'box', [0, 0.14, 0.30], [0.68, 0.62, 0.16], [-12, 0, 0], col, M(col));
                addPrim(root, 'box', [0, 0.48, 0.34], [0.36, 0.2, 0.14], null, dark, M(dark));
                // Dashboard + steering wheel
                addPrim(root, 'box', [0, 0.04, -0.38], [0.84, 0.34, 0.20], null, dark, M(dark));
                addPrim(root, 'box', [0, 0.12, -0.27], [0.5, 0.12, 0.04], null, '#00f2ff', M('#00f2ff', { emissive: '#00d2d3', emissiveIntensity: 1.5 }));
                addPrim(root, 'cylinder', [0, 0.12, -0.18], [0.34, 0.06, 0.34], [65, 0, 0], chrome, M(chrome, { metal: 0.7 }));
                // Roll bar
                addPrim(root, 'cylinder', [-0.42, 0.16, 0.36], [0.07, 0.95, 0.07], null, chrome, M(chrome, { metal: 0.8 }));
                addPrim(root, 'cylinder', [0.42, 0.16, 0.36], [0.07, 0.95, 0.07], null, chrome, M(chrome, { metal: 0.8 }));
                addPrim(root, 'cylinder', [0, 0.62, 0.36], [0.07, 0.9, 0.07], [0, 0, 90], chrome, M(chrome, { metal: 0.8 }));
                break;
            }
            case 'crash_dummy_seat': {
                // Chair frame
                addPrim(root, 'box', [0, -0.42, 0], [0.92, 0.16, 0.92], null, dark, M(dark, { metal: 0.4 }));
                addPrim(root, 'box', [0, -0.22, 0.04], [0.74, 0.18, 0.66], null, '#384152', M('#384152'));
                addPrim(root, 'box', [0, 0.16, 0.32], [0.74, 0.72, 0.16], [-10, 0, 0], '#384152', M('#384152'));
                addPrim(root, 'box', [0, 0.60, 0.38], [0.38, 0.24, 0.14], null, dark, M(dark));
                addPrim(root, 'box', [-0.39, -0.05, 0.02], [0.08, 0.28, 0.62], null, dark, M(dark));
                addPrim(root, 'box', [0.39, -0.05, 0.02], [0.08, 0.28, 0.62], null, dark, M(dark));

                // Seated articulated Crash Test Dummy (moves with G-forces & hides when ejected as Ammo ragdoll!)
                const dummyRoot = new pc.Entity('SeatedDummy');
                const dummyCol = col || '#fbc531';
                // Pelvis
                addPrim(dummyRoot, 'box', [0, -0.06, 0.04], [0.42, 0.18, 0.30], null, dark, M(dark));
                // Torso pivot
                const torso = new pc.Entity('DummyTorso');
                torso.setLocalPosition(0, 0.02, 0.06);
                addPrim(torso, 'box', [0, 0.24, 0], [0.44, 0.48, 0.26], null, dummyCol, M(dummyCol, { gloss: 0.55 }));
                addPrim(torso, 'box', [0, 0.24, -0.135], [0.16, 0.16, 0.03], null, dark, M(dark)); // chest target badge
                // Head
                const head = new pc.Entity('DummyHead');
                head.setLocalPosition(0, 0.56, -0.02);
                addPrim(head, 'sphere', [0, 0.12, 0], [0.36, 0.38, 0.36], null, dummyCol, M(dummyCol, { gloss: 0.6 }));
                addPrim(head, 'box', [0, 0.13, -0.16], [0.22, 0.08, 0.06], null, dark, M(dark)); // crash-test visor band
                addPrim(head, 'box', [0, 0.20, 0], [0.05, 0.26, 0.37], null, dark, M(dark)); // test stripe
                torso.addChild(head);
                // Arms
                const leftArm = new pc.Entity('DummyArmL');
                leftArm.setLocalPosition(-0.29, 0.40, -0.02);
                addPrim(leftArm, 'capsule', [0, -0.12, -0.16], [0.14, 0.46, 0.14], [70, 0, 10], dummyCol, M(dummyCol));
                torso.addChild(leftArm);
                const rightArm = new pc.Entity('DummyArmR');
                rightArm.setLocalPosition(0.29, 0.40, -0.02);
                addPrim(rightArm, 'capsule', [0, -0.12, -0.16], [0.14, 0.46, 0.14], [70, 0, -10], dummyCol, M(dummyCol));
                torso.addChild(rightArm);
                dummyRoot.addChild(torso);
                // Legs (bent seated!)
                addPrim(dummyRoot, 'capsule', [-0.14, -0.08, -0.24], [0.15, 0.42, 0.15], [88, 0, 0], dummyCol, M(dummyCol));
                addPrim(dummyRoot, 'capsule', [0.14, -0.08, -0.24], [0.15, 0.42, 0.15], [88, 0, 0], dummyCol, M(dummyCol));
                addPrim(dummyRoot, 'capsule', [-0.14, -0.28, -0.40], [0.14, 0.40, 0.14], [0, 0, 0], dark, M(dark));
                addPrim(dummyRoot, 'capsule', [0.14, -0.28, -0.40], [0.14, 0.40, 0.14], [0, 0, 0], dark, M(dark));
                root.addChild(dummyRoot);
                animParts.dummy = { root: dummyRoot, torso, head, leftArm, rightArm };
                break;
            }
            case 'chassis_block':
            case 'clean_block': {
                addPrim(root, 'box', [0, 0, 0], [1.0, 1.0, 1.0], null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'wedge_block':
            case 'clean_wedge': {
                addCustomShape(root, 'wedge', null, null, null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'half_slab':
            case 'clean_half_block': {
                addPrim(root, 'box', [0, -0.25, 0], [1.0, 0.5, 1.0], null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_quarter_plate': {
                addPrim(root, 'box', [0, -0.40, 0], [1.0, 0.2, 1.0], null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_slope_2': {
                addCustomShape(root, 'slope_2', null, null, null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_slope_3': {
                addCustomShape(root, 'slope_3', null, null, null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_slope_low': {
                addCustomShape(root, 'slope_low', null, null, null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_wedge_corner': {
                addCustomShape(root, 'wedge_corner', null, null, null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_inner_corner': {
                addCustomShape(root, 'inner_corner', null, null, null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_bevel_corner': {
                addCustomShape(root, 'bevel_corner', null, null, null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_pyramid': {
                addCustomShape(root, 'pyramid', null, null, null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_cylinder': {
                addPrim(root, 'cylinder', [0, 0, 0], [1.0, 1.0, 1.0], [90, 0, 0], col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_half_cyl': {
                addCustomShape(root, 'half_cyl', null, null, null, col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_sphere': {
                addPrim(root, 'sphere', [0, 0, 0], [1.0, 1.0, 1.0], null, col, M(col, { metal: 0.15, gloss: 0.55 }));
                break;
            }
            case 'clean_cone': {
                addPrim(root, 'cone', [0, 0, 0], [1.0, 1.0, 1.0], [-90, 0, 0], col, M(col, { metal: 0.15, gloss: 0.52 }));
                break;
            }
            case 'clean_beam': {
                addPrim(root, 'box', [0, 0, 0], [0.28, 1.0, 0.28], null, col, M(col, { metal: 0.2, gloss: 0.52 }));
                break;
            }
            case 'armored_block': {
                addPrim(root, 'box', [0, 0, 0], [0.99, 0.99, 0.99], null, col, M(col, { metal: 0.7, gloss: 0.6 }));
                addPrim(root, 'box', [0, 0, 0], [1.03, 0.72, 0.72], null, dark, M(dark, { metal: 0.85 }));
                addPrim(root, 'box', [0, 0, 0], [0.72, 0.72, 1.03], null, dark, M(dark, { metal: 0.85 }));
                addPrim(root, 'box', [0, 0.48, 0], [0.72, 0.08, 0.72], null, chrome, M(chrome, { metal: 0.9 }));
                break;
            }
            case 'glass_canopy': {
                addPrim(root, 'box', [0, -0.42, 0], [0.96, 0.16, 0.96], null, dark, M(dark, { metal: 0.5 }));
                addPrim(root, 'sphere', [0, -0.05, 0.04], [0.96, 0.88, 1.06], null, col, { metal: 0.1, gloss: 0.95, opacity: 0.52 });
                addPrim(root, 'box', [0, 0.25, 0], [0.08, 0.5, 0.92], null, dark, M(dark));
                break;
            }
            case 'bumper_ram': {
                addPrim(root, 'box', [0, -0.1, 0.18], [0.98, 0.75, 0.6], null, col, M(col, { metal: 0.65 }));
                addPrim(root, 'box', [0, -0.25, -0.18], [1.15, 0.42, 0.4], [25, 0, 0], dark, M(dark, { metal: 0.8 }));
                for (let sx = -0.42; sx <= 0.43; sx += 0.28) {
                    addPrim(root, 'cone', [sx, -0.2, -0.52], [0.22, 0.55, 0.22], [-90, 0, 0], chrome, M(chrome, { metal: 0.9, gloss: 0.85 }));
                }
                break;
            }
            case 'spoiler_wing': {
                addPrim(root, 'box', [-0.35, -0.05, 0.1], [0.1, 0.85, 0.35], [-18, 0, 0], dark, M(dark, { metal: 0.6 }));
                addPrim(root, 'box', [0.35, -0.05, 0.1], [0.1, 0.85, 0.35], [-18, 0, 0], dark, M(dark, { metal: 0.6 }));
                addPrim(root, 'box', [0, 0.40, 0.18], [2.1, 0.12, 0.52], [12, 0, 0], col, M(col, { metal: 0.3, gloss: 0.7 }));
                addPrim(root, 'box', [-1.05, 0.38, 0.18], [0.08, 0.42, 0.6], null, col, M(col));
                addPrim(root, 'box', [1.05, 0.38, 0.18], [0.08, 0.42, 0.6], null, col, M(col));
                break;
            }
            case 'gyro_stabilizer': {
                addPrim(root, 'box', [0, -0.42, 0], [0.92, 0.16, 0.92], null, dark, M(dark, { metal: 0.6 }));
                addPrim(root, 'box', [0, 0.42, 0], [0.92, 0.16, 0.92], null, dark, M(dark, { metal: 0.6 }));
                const spin = new pc.Entity('gyroSpin');
                addPrim(spin, 'cylinder', [0, 0, 0], [0.8, 0.16, 0.8], null, col, M(col, { metal: 0.85, emissive: col, emissiveIntensity: 0.5 }));
                addPrim(spin, 'cylinder', [0, 0, 0], [0.68, 0.14, 0.68], [90, 0, 0], chrome, M(chrome, { metal: 0.9 }));
                addPrim(spin, 'sphere', [0, 0, 0], [0.32, 0.32, 0.32], null, '#00f2ff', M('#00f2ff', { emissive: '#00f2ff', emissiveIntensity: 1.8 }));
                root.addChild(spin);
                animParts.spinners.push({ entity: spin, axis: 'y', speed: 360 });
                break;
            }

            // ==================== WHEELS ====================
            case 'arcade_wheel':
            case 'monster_wheel':
            case 'racing_slick':
            case 'omni_hover_wheel': {
                const r = partId === 'monster_wheel' ? 1.48 : (partId === 'racing_slick' ? 0.96 : 1.08);
                const w = partId === 'monster_wheel' ? 0.85 : (partId === 'racing_slick' ? 0.68 : 0.56);
                // Mount strut
                addPrim(root, 'box', [0, 0.28, 0], [0.42, 0.42, 0.42], null, dark, M(dark, { metal: 0.6 }));
                const wheelHub = new pc.Entity('wheelSpin');
                wheelHub.setLocalPosition(0, -0.1, 0);
                addPrim(wheelHub, 'cylinder', [0, 0, 0], [r, w, r], [0, 0, 90], rubber, M(rubber, { gloss: 0.25 }));
                addPrim(wheelHub, 'cylinder', [0, 0, 0], [r * 0.62, w + 0.04, r * 0.62], [0, 0, 90], col, M(col, { metal: 0.75, gloss: 0.8 }));
                addPrim(wheelHub, 'box', [0, 0, 0], [w + 0.06, r * 0.58, 0.12], null, chrome, M(chrome, { metal: 0.9 }));
                addPrim(wheelHub, 'box', [0, 0, 0], [w + 0.06, 0.12, r * 0.58], null, chrome, M(chrome, { metal: 0.9 }));
                if (partId === 'omni_hover_wheel') {
                    addPrim(wheelHub, 'cylinder', [0, 0, 0], [r * 0.86, w + 0.02, r * 0.86], [0, 0, 90], '#00f2ff', M('#00f2ff', { emissive: '#00f2ff', emissiveIntensity: 1.4 }));
                }
                if (partId === 'racing_slick') {
                    addPrim(wheelHub, 'cylinder', [0, 0, 0], [r * 0.98, w * 0.22, r * 0.98], [0, 0, 90], col, M(col, { emissive: col, emissiveIntensity: 0.6 }));
                }
                root.addChild(wheelHub);
                animParts.wheels.push(wheelHub);
                break;
            }
            case 'tank_tread': {
                addPrim(root, 'box', [0, 0.1, 0], [0.85, 0.5, 1.35], null, col, M(col, { metal: 0.6 }));
                addPrim(root, 'box', [0, -0.26, 0], [0.76, 0.42, 1.55], null, rubber, M(rubber));
                addPrim(root, 'cylinder', [0, -0.26, -0.62], [0.46, 0.82, 0.46], [0, 0, 90], chrome, M(chrome, { metal: 0.8 }));
                addPrim(root, 'cylinder', [0, -0.26, 0.62], [0.46, 0.82, 0.46], [0, 0, 90], chrome, M(chrome, { metal: 0.8 }));
                addPrim(root, 'cylinder', [0, -0.26, 0], [0.42, 0.82, 0.42], [0, 0, 90], dark, M(dark));
                break;
            }

            // ==================== SLEDS & WINTER ====================
            case 'sled_runner': {
                addPrim(root, 'box', [0, 0.05, -0.35], [0.16, 0.72, 0.16], null, wood, M(wood));
                addPrim(root, 'box', [0, 0.05, 0.35], [0.16, 0.72, 0.16], null, wood, M(wood));
                addPrim(root, 'box', [0, -0.34, 0.05], [0.34, 0.12, 1.65], null, col, M(col, { gloss: 0.7 }));
                addPrim(root, 'box', [0, -0.41, 0.05], [0.26, 0.06, 1.68], null, chrome, M(chrome, { metal: 0.95, gloss: 0.9 }));
                addPrim(root, 'box', [0, -0.15, -0.88], [0.34, 0.12, 0.55], [40, 0, 0], col, M(col));
                break;
            }
            case 'ice_blade': {
                addPrim(root, 'box', [0, 0.25, 0], [0.45, 0.4, 0.95], null, dark, M(dark, { metal: 0.7 }));
                addPrim(root, 'box', [0, -0.2, 0], [0.10, 0.58, 1.75], null, chrome, M(chrome, { metal: 0.95, gloss: 0.95 }));
                addPrim(root, 'box', [0, -0.44, 0], [0.12, 0.08, 1.85], null, '#70e1ff', M('#70e1ff', { emissive: '#00d2d3', emissiveIntensity: 1.2 }));
                break;
            }
            case 'snow_plow': {
                addPrim(root, 'box', [0, -0.05, 0.22], [0.95, 0.7, 0.45], null, dark, M(dark, { metal: 0.6 }));
                addPrim(root, 'box', [-0.42, -0.08, -0.22], [0.95, 0.78, 0.16], [15, 28, 0], col, M(col, { metal: 0.45 }));
                addPrim(root, 'box', [0.42, -0.08, -0.22], [0.95, 0.78, 0.16], [15, -28, 0], col, M(col, { metal: 0.45 }));
                addPrim(root, 'box', [0, 0.24, -0.42], [1.4, 0.12, 0.12], null, '#e84118', M('#e84118', { emissive: '#ff5252', emissiveIntensity: 0.6 }));
                break;
            }
            case 'santa_sleigh_rail': {
                addPrim(root, 'box', [0, -0.2, 0], [0.94, 0.56, 0.98], null, col, M(col, { gloss: 0.65 }));
                addPrim(root, 'box', [0, 0.14, 0], [0.98, 0.14, 1.02], null, gold, M(gold, { metal: 0.85, gloss: 0.85 }));
                addPrim(root, 'sphere', [0, 0.34, -0.32], [0.26, 0.26, 0.26], null, '#fff200', M('#fff200', { emissive: '#fbc531', emissiveIntensity: 1.6 }));
                addPrim(root, 'box', [0, -0.46, 0], [0.22, 0.08, 1.4], null, gold, M(gold, { metal: 0.85 }));
                break;
            }
            case 'reindeer_thruster': {
                // Stylized mechanical festive reindeer
                addPrim(root, 'box', [0, 0.04, 0.06], [0.48, 0.46, 0.82], null, col, M(col));
                addPrim(root, 'box', [0, 0.38, -0.32], [0.32, 0.32, 0.42], null, col, M(col));
                // Glowing red nose!
                addPrim(root, 'sphere', [0, 0.38, -0.56], [0.18, 0.18, 0.18], null, '#ff2e2e', M('#ff2e2e', { emissive: '#ff2e2e', emissiveIntensity: 2.2 }));
                // Antlers
                addPrim(root, 'box', [-0.18, 0.68, -0.28], [0.08, 0.38, 0.08], [0, 0, 22], gold, M(gold, { metal: 0.7 }));
                addPrim(root, 'box', [0.18, 0.68, -0.28], [0.08, 0.38, 0.08], [0, 0, -22], gold, M(gold, { metal: 0.7 }));
                // Jet hooves
                addPrim(root, 'cylinder', [-0.18, -0.3, -0.2], [0.12, 0.36, 0.12], null, dark, M(dark));
                addPrim(root, 'cylinder', [0.18, -0.3, -0.2], [0.12, 0.36, 0.12], null, dark, M(dark));
                addPrim(root, 'cylinder', [-0.18, -0.3, 0.28], [0.12, 0.36, 0.12], null, dark, M(dark));
                addPrim(root, 'cylinder', [0.18, -0.3, 0.28], [0.12, 0.36, 0.12], null, dark, M(dark));
                const f = addPrim(root, 'cone', [0, 0.04, 0.68], [0.35, 0.65, 0.35], [90, 0, 0], '#ff4757', M('#ff4757', { emissive: '#ff6b35', emissiveIntensity: 2.2, opacity: 0.85 }));
                f.enabled = false;
                animParts.flames.push(f);
                break;
            }

            // ==================== PLANES & AERO ====================
            case 'wing_panel': {
                addPrim(root, 'box', [0, 0, 0], [2.4, 0.14, 1.05], null, col, M(col, { gloss: 0.65 }));
                addPrim(root, 'box', [0, 0, -0.52], [2.4, 0.11, 0.18], [18, 0, 0], '#e84118', M('#e84118'));
                addPrim(root, 'box', [-1.22, 0.06, 0], [0.1, 0.26, 0.95], null, '#e84118', M('#e84118'));
                addPrim(root, 'box', [1.22, 0.06, 0], [0.1, 0.26, 0.95], null, '#e84118', M('#e84118'));
                break;
            }
            case 'delta_wing': {
                addPrim(root, 'box', [0, 0, 0.15], [2.6, 0.12, 0.85], null, col, M(col, { metal: 0.35, gloss: 0.7 }));
                addPrim(root, 'box', [0, 0, -0.25], [1.6, 0.12, 0.65], null, col, M(col, { metal: 0.35 }));
                addPrim(root, 'box', [0, 0, -0.58], [0.85, 0.12, 0.4], null, '#00a8ff', M('#00a8ff', { emissive: '#00a8ff', emissiveIntensity: 0.8 }));
                break;
            }
            case 'tail_fin': {
                addPrim(root, 'box', [0, -0.4, 0], [0.42, 0.18, 0.95], null, dark, M(dark));
                addPrim(root, 'box', [0, 0.28, 0.12], [0.14, 1.35, 0.86], [-18, 0, 0], col, M(col, { gloss: 0.6 }));
                addPrim(root, 'box', [0, 0.85, 0.28], [0.16, 0.22, 0.6], null, gold, M(gold));
                break;
            }
            case 'control_flap': {
                addPrim(root, 'box', [0, 0, -0.18], [1.65, 0.12, 0.48], null, dark, M(dark));
                addPrim(root, 'box', [0, 0, 0.28], [1.62, 0.10, 0.45], null, col, M(col, { gloss: 0.6 }));
                break;
            }
            case 'propeller_engine': {
                addPrim(root, 'cylinder', [0, 0, 0.08], [0.76, 0.75, 0.76], [90, 0, 0], dark, M(dark, { metal: 0.65 }));
                const prop = new pc.Entity('propSpin');
                prop.setLocalPosition(0, 0, -0.42);
                addPrim(prop, 'cone', [0, 0, -0.12], [0.36, 0.38, 0.36], [-90, 0, 0], col, M(col, { metal: 0.5 }));
                addPrim(prop, 'box', [0, 0, 0], [2.3, 0.18, 0.06], [0, 0, 0], chrome, M(chrome, { metal: 0.8 }));
                addPrim(prop, 'box', [0, 0, 0], [0.18, 2.3, 0.06], [0, 0, 0], chrome, M(chrome, { metal: 0.8 }));
                root.addChild(prop);
                animParts.spinners.push({ entity: prop, axis: 'z', speed: 920 });
                break;
            }
            case 'helicopter_rotor': {
                addPrim(root, 'box', [0, -0.35, 0], [0.68, 0.3, 0.68], null, col, M(col, { metal: 0.5 }));
                addPrim(root, 'cylinder', [0, 0.12, 0], [0.18, 0.85, 0.18], null, chrome, M(chrome, { metal: 0.85 }));
                const rotor = new pc.Entity('rotorSpin');
                rotor.setLocalPosition(0, 0.56, 0);
                addPrim(rotor, 'cylinder', [0, 0, 0], [0.34, 0.16, 0.34], null, dark, M(dark));
                addPrim(rotor, 'box', [0, 0, 0], [4.6, 0.06, 0.26], null, dark, M(dark, { metal: 0.5 }));
                addPrim(rotor, 'box', [0, 0, 0], [0.26, 0.06, 4.6], null, dark, M(dark, { metal: 0.5 }));
                addPrim(rotor, 'box', [-2.2, 0.01, 0], [0.3, 0.07, 0.28], null, gold, M(gold));
                addPrim(rotor, 'box', [2.2, 0.01, 0], [0.3, 0.07, 0.28], null, gold, M(gold));
                root.addChild(rotor);
                animParts.spinners.push({ entity: rotor, axis: 'y', speed: 760 });
                break;
            }
            case 'hot_air_balloon': {
                addPrim(root, 'box', [0, -0.4, 0], [0.55, 0.2, 0.55], null, wood, M(wood));
                addPrim(root, 'cylinder', [0, 0.35, 0], [0.06, 1.4, 0.06], null, chrome, M(chrome));
                addPrim(root, 'sphere', [0, 1.85, 0], [1.85, 2.05, 1.85], null, col, M(col, { gloss: 0.5 }));
                addPrim(root, 'cylinder', [0, 1.85, 0], [1.89, 0.38, 1.89], null, gold, M(gold));
                break;
            }

            // ==================== BOATS & SEA ====================
            case 'boat_hull': {
                addPrim(root, 'box', [0, 0.15, 0], [0.98, 0.45, 0.98], null, col, M(col, { gloss: 0.7 }));
                addPrim(root, 'box', [0, -0.22, 0], [0.72, 0.45, 0.98], null, '#273c75', M('#273c75', { gloss: 0.6 }));
                addPrim(root, 'box', [0, 0.02, 0], [1.02, 0.1, 1.02], null, '#e84118', M('#e84118'));
                break;
            }
            case 'pontoon_float': {
                addPrim(root, 'cylinder', [0, -0.05, 0], [0.88, 1.25, 0.88], [90, 0, 0], col, M(col, { gloss: 0.5 }));
                addPrim(root, 'sphere', [0, -0.05, -0.62], [0.88, 0.88, 0.68], null, col, M(col));
                addPrim(root, 'sphere', [0, -0.05, 0.62], [0.88, 0.88, 0.68], null, col, M(col));
                addPrim(root, 'cylinder', [0, -0.05, 0], [0.92, 0.2, 0.92], [90, 0, 0], '#f5f6fa', M('#f5f6fa'));
                break;
            }
            case 'hydrofoil_wing': {
                addPrim(root, 'box', [0, 0.05, 0], [0.14, 0.9, 0.45], null, dark, M(dark, { metal: 0.7 }));
                addPrim(root, 'box', [0, -0.44, 0], [2.1, 0.1, 0.48], null, col, M(col, { metal: 0.5, emissive: col, emissiveIntensity: 0.45 }));
                break;
            }
            case 'outboard_motor': {
                addPrim(root, 'box', [0, 0.25, 0.1], [0.62, 0.5, 0.68], null, col, M(col, { gloss: 0.7 }));
                addPrim(root, 'box', [0, -0.2, 0.2], [0.22, 0.62, 0.34], null, dark, M(dark, { metal: 0.7 }));
                const prop = new pc.Entity('outboardProp');
                prop.setLocalPosition(0, -0.38, 0.44);
                addPrim(prop, 'box', [0, 0, 0], [0.76, 0.16, 0.08], null, gold, M(gold, { metal: 0.8 }));
                addPrim(prop, 'box', [0, 0, 0], [0.16, 0.76, 0.08], null, gold, M(gold, { metal: 0.8 }));
                root.addChild(prop);
                animParts.spinners.push({ entity: prop, axis: 'z', speed: 780 });
                break;
            }
            case 'paddle_wheel': {
                addPrim(root, 'box', [0, 0.28, 0], [0.45, 0.35, 0.45], null, dark, M(dark));
                const pw = new pc.Entity('paddleSpin');
                pw.setLocalPosition(0, -0.1, 0);
                addPrim(pw, 'cylinder', [0, 0, 0], [1.15, 0.14, 1.15], [0, 0, 90], col, M(col));
                for (let a = 0; a < 180; a += 30) {
                    addPrim(pw, 'box', [0, 0, 0], [0.72, 1.38, 0.12], [a, 0, 0], wood, M(wood));
                }
                root.addChild(pw);
                animParts.wheels.push(pw);
                animParts.spinners.push({ entity: pw, axis: 'x', speed: 240 });
                break;
            }
            case 'sail_mast': {
                addPrim(root, 'cylinder', [0, 1.1, 0], [0.16, 3.0, 0.16], null, wood, M(wood));
                addPrim(root, 'cylinder', [0, 2.15, -0.08], [0.12, 2.3, 0.12], [0, 0, 90], wood, M(wood));
                addPrim(root, 'box', [0, 1.25, -0.16], [2.2, 1.75, 0.08], [8, 0, 0], col, M(col));
                addPrim(root, 'box', [0, 1.25, -0.21], [0.65, 0.65, 0.05], [8, 0, 0], dark, M(dark));
                break;
            }

            // ==================== ROCKETS & JETS ====================
            case 'jet_turbine': {
                addPrim(root, 'cylinder', [0, 0, 0], [0.84, 1.18, 0.84], [90, 0, 0], col, M(col, { metal: 0.7, gloss: 0.75 }));
                addPrim(root, 'cylinder', [0, 0, -0.58], [0.76, 0.14, 0.76], [90, 0, 0], chrome, M(chrome, { metal: 0.9 }));
                addPrim(root, 'cylinder', [0, 0, 0.56], [0.64, 0.24, 0.64], [90, 0, 0], dark, M(dark, { metal: 0.8 }));
                const f = addPrim(root, 'cone', [0, 0, 1.18], [0.58, 1.2, 0.58], [90, 0, 0], '#00f2ff', M('#00f2ff', { emissive: '#00d2d3', emissiveIntensity: 2.5, opacity: 0.88 }));
                f.enabled = false;
                animParts.flames.push(f);
                break;
            }
            case 'rocket_booster': {
                addPrim(root, 'cylinder', [0, 0, -0.05], [0.86, 1.25, 0.86], [90, 0, 0], col, M(col, { gloss: 0.6 }));
                addPrim(root, 'cone', [0, 0, -0.82], [0.86, 0.52, 0.86], [-90, 0, 0], '#e84118', M('#e84118'));
                addPrim(root, 'cylinder', [0, 0, 0.1], [0.89, 0.24, 0.89], [90, 0, 0], '#e84118', M('#e84118'));
                addPrim(root, 'cone', [0, 0, 0.68], [0.72, 0.42, 0.72], [-90, 0, 0], dark, M(dark, { metal: 0.8 }));
                const f = addPrim(root, 'cone', [0, 0, 1.45], [0.68, 1.5, 0.68], [90, 0, 0], '#ff9f43', M('#ff9f43', { emissive: '#ff6b35', emissiveIntensity: 2.6, opacity: 0.9 }));
                f.enabled = false;
                animParts.flames.push(f);
                break;
            }
            case 'super_rocket': {
                addPrim(root, 'cylinder', [0, 0, -0.05], [1.1, 1.35, 1.1], [90, 0, 0], col, M(col, { metal: 0.5 }));
                addPrim(root, 'cylinder', [0, 0, -0.45], [1.14, 0.22, 1.14], [90, 0, 0], gold, M(gold, { metal: 0.8 }));
                // Triple bell nozzles!
                const offs = [[-0.28, -0.2, 0.72], [0.28, -0.2, 0.72], [0, 0.28, 0.72]];
                offs.forEach(o => addPrim(root, 'cone', o, [0.46, 0.48, 0.46], [-90, 0, 0], dark, M(dark, { metal: 0.85 })));
                const f = addPrim(root, 'cone', [0, 0, 1.85], [1.05, 2.2, 1.05], [90, 0, 0], '#ff5252', M('#ff5252', { emissive: '#ff9f43', emissiveIntensity: 3.0, opacity: 0.92 }));
                f.enabled = false;
                animParts.flames.push(f);
                break;
            }
            case 'hover_thruster': {
                addPrim(root, 'box', [0, 0.2, 0], [0.9, 0.48, 0.9], null, col, M(col, { metal: 0.45 }));
                addPrim(root, 'cylinder', [0, -0.24, 0], [0.76, 0.36, 0.76], null, dark, M(dark, { metal: 0.75 }));
                addPrim(root, 'cylinder', [0, -0.42, 0], [0.64, 0.08, 0.64], null, '#00f2ff', M('#00f2ff', { emissive: '#00f2ff', emissiveIntensity: 2.2 }));
                const f = addPrim(root, 'cone', [0, -0.88, 0], [0.55, 0.85, 0.55], [180, 0, 0], '#00f2ff', M('#00f2ff', { emissive: '#00d2d3', emissiveIntensity: 2.2, opacity: 0.75 }));
                animParts.flames.push(f);
                break;
            }
            case 'spring_jumper': {
                addPrim(root, 'box', [0, 0.36, 0], [0.9, 0.24, 0.9], null, col, M(col, { metal: 0.5 }));
                addPrim(root, 'cylinder', [0, 0, 0], [0.24, 0.75, 0.24], null, chrome, M(chrome, { metal: 0.9 }));
                for (let y = -0.25; y <= 0.22; y += 0.14) {
                    addPrim(root, 'cylinder', [0, y, 0], [0.58, 0.06, 0.58], null, gold, M(gold, { metal: 0.8 }));
                }
                addPrim(root, 'box', [0, -0.4, 0], [0.85, 0.16, 0.85], null, dark, M(dark));
                break;
            }
            case 'fan_blower': {
                addPrim(root, 'cylinder', [0, 0, 0], [0.98, 0.58, 0.98], [90, 0, 0], col, M(col, { gloss: 0.5 }));
                const fan = new pc.Entity('fanSpin');
                addPrim(fan, 'box', [0, 0, 0], [0.84, 0.18, 0.08], [0, 0, 0], dark, M(dark));
                addPrim(fan, 'box', [0, 0, 0], [0.18, 0.84, 0.08], [0, 0, 0], dark, M(dark));
                addPrim(fan, 'cylinder', [0, 0, 0], [0.26, 0.18, 0.26], [90, 0, 0], chrome, M(chrome, { metal: 0.8 }));
                root.addChild(fan);
                animParts.spinners.push({ entity: fan, axis: 'z', speed: 840 });
                break;
            }
            case 'firework_pack': {
                addPrim(root, 'box', [0, -0.1, 0], [0.86, 0.35, 0.78], null, dark, M(dark));
                const fCols = ['#ff5252', '#fbc531', '#00d2d3', '#ff6bcb', '#4cd137'];
                const pts = [[-0.25, 0.18], [0.25, 0.18], [0, 0.35], [-0.24, -0.05], [0.24, -0.05]];
                pts.forEach((p, idx) => {
                    addPrim(root, 'cylinder', [p[0], p[1], 0], [0.22, 0.95, 0.22], [90, 0, 0], fCols[idx], M(fCols[idx]));
                    addPrim(root, 'cone', [p[0], p[1], -0.58], [0.26, 0.28, 0.26], [-90, 0, 0], gold, M(gold));
                });
                const f = addPrim(root, 'cone', [0, 0.12, 1.1], [0.7, 1.25, 0.7], [90, 0, 0], '#ff6bcb', M('#ff6bcb', { emissive: '#fbc531', emissiveIntensity: 2.5, opacity: 0.88 }));
                f.enabled = false;
                animParts.flames.push(f);
                break;
            }

            // ==================== ALIEN TECH ====================
            case 'alien_antigrav': {
                addPrim(root, 'box', [0, -0.4, 0], [0.92, 0.16, 0.92], null, '#1e272e', M('#1e272e', { metal: 0.85 }));
                addPrim(root, 'box', [0, 0.4, 0], [0.92, 0.16, 0.92], null, '#1e272e', M('#1e272e', { metal: 0.85 }));
                const orb = new pc.Entity('alienOrb');
                addPrim(orb, 'sphere', [0, 0, 0], [0.58, 0.58, 0.58], null, '#2ecc71', M('#2ecc71', { emissive: '#00ff88', emissiveIntensity: 2.4 }));
                addPrim(orb, 'cylinder', [0, 0, 0], [0.92, 0.08, 0.92], [25, 0, 20], '#00f2ff', M('#00f2ff', { emissive: '#00ffaa', emissiveIntensity: 1.8 }));
                root.addChild(orb);
                animParts.spinners.push({ entity: orb, axis: 'y', speed: 240 });
                break;
            }
            case 'alien_ufo_disc': {
                addPrim(root, 'cylinder', [0, 0, 0], [1.45, 0.24, 1.45], null, col, M(col, { metal: 0.85, gloss: 0.9 }));
                addPrim(root, 'cylinder', [0, 0.15, 0], [0.9, 0.16, 0.9], null, '#2ecc71', M('#2ecc71', { emissive: '#00ff88', emissiveIntensity: 1.6 }));
                addPrim(root, 'cylinder', [0, -0.14, 0], [0.9, 0.12, 0.9], null, '#00f2ff', M('#00f2ff', { emissive: '#00f2ff', emissiveIntensity: 1.5 }));
                break;
            }
            case 'alien_warp_drive': {
                addPrim(root, 'cylinder', [0, 0, 0], [0.95, 0.95, 0.95], [90, 0, 0], '#1e272e', M('#1e272e', { metal: 0.85 }));
                const ring = new pc.Entity('warpRing');
                addPrim(ring, 'cylinder', [0, 0, 0.3], [1.18, 0.18, 1.18], [90, 0, 0], col, M(col, { emissive: '#a29bfe', emissiveIntensity: 2.5 }));
                addPrim(ring, 'sphere', [0, 0, 0.48], [0.55, 0.55, 0.55], null, '#00f2ff', M('#00f2ff', { emissive: '#a29bfe', emissiveIntensity: 3.0 }));
                root.addChild(ring);
                animParts.spinners.push({ entity: ring, axis: 'z', speed: 540 });
                const f = addPrim(root, 'cone', [0, 0, 1.6], [0.9, 2.0, 0.9], [90, 0, 0], '#a29bfe', M('#a29bfe', { emissive: '#00f2ff', emissiveIntensity: 3.0, opacity: 0.85 }));
                f.enabled = false;
                animParts.flames.push(f);
                break;
            }
            case 'alien_abductor': {
                addPrim(root, 'cylinder', [0, 0.25, 0], [0.85, 0.35, 0.85], null, '#1e272e', M('#1e272e', { metal: 0.8 }));
                addPrim(root, 'cone', [0, -0.25, 0], [0.95, 0.65, 0.95], null, '#2ecc71', M('#2ecc71', { emissive: '#00ff88', emissiveIntensity: 2.2, opacity: 0.72 }));
                break;
            }
            case 'alien_plasma_cannon': {
                addPrim(root, 'box', [0, -0.08, 0.12], [0.68, 0.54, 0.78], null, '#1e272e', M('#1e272e', { metal: 0.8 }));
                addPrim(root, 'cylinder', [-0.22, 0.02, -0.58], [0.16, 0.95, 0.16], [90, 0, 0], col, M(col, { emissive: '#00ff88', emissiveIntensity: 1.8 }));
                addPrim(root, 'cylinder', [0.22, 0.02, -0.58], [0.16, 0.95, 0.16], [90, 0, 0], col, M(col, { emissive: '#00ff88', emissiveIntensity: 1.8 }));
                addPrim(root, 'sphere', [0, 0.18, 0.05], [0.38, 0.38, 0.38], null, '#00ff88', M('#00ff88', { emissive: '#00ff88', emissiveIntensity: 2.4 }));
                break;
            }

            // ==================== WEAPONS ====================
            case 'minigun': {
                addPrim(root, 'box', [0, -0.1, 0.22], [0.65, 0.58, 0.65], null, dark, M(dark, { metal: 0.7 }));
                const barrels = new pc.Entity('minigunBarrels');
                barrels.setLocalPosition(0, 0, -0.45);
                for (let a = 0; a < 360; a += 60) {
                    const rad = a * Math.PI / 180;
                    addPrim(barrels, 'cylinder', [Math.cos(rad) * 0.16, Math.sin(rad) * 0.16, 0], [0.08, 1.05, 0.08], [90, 0, 0], col, M(col, { metal: 0.85 }));
                }
                addPrim(barrels, 'cylinder', [0, 0, -0.35], [0.46, 0.1, 0.46], [90, 0, 0], dark, M(dark, { metal: 0.8 }));
                root.addChild(barrels);
                animParts.spinners.push({ entity: barrels, axis: 'z', speed: 0, weaponSpin: true });
                break;
            }
            case 'tank_cannon': {
                addPrim(root, 'box', [0, -0.04, 0.12], [0.92, 0.68, 0.92], null, col, M(col, { metal: 0.65 }));
                addPrim(root, 'cylinder', [0, 0.05, -0.82], [0.28, 1.45, 0.28], [90, 0, 0], dark, M(dark, { metal: 0.85 }));
                addPrim(root, 'cylinder', [0, 0.05, -1.52], [0.38, 0.28, 0.38], [90, 0, 0], chrome, M(chrome, { metal: 0.9 }));
                break;
            }
            case 'rocket_launcher': {
                addPrim(root, 'box', [0, 0, 0], [0.88, 0.88, 0.98], null, col, M(col, { metal: 0.45 }));
                const tubes = [[-0.22, 0.22], [0.22, 0.22], [-0.22, -0.22], [0.22, -0.22]];
                tubes.forEach(t => {
                    addPrim(root, 'cylinder', [t[0], t[1], -0.1], [0.28, 1.12, 0.28], [90, 0, 0], dark, M(dark, { metal: 0.7 }));
                    addPrim(root, 'cone', [t[0], t[1], -0.58], [0.22, 0.28, 0.22], [-90, 0, 0], '#ff5252', M('#ff5252'));
                });
                break;
            }
            case 'railgun': {
                addPrim(root, 'box', [0, -0.05, 0.2], [0.82, 0.66, 0.72], null, dark, M(dark, { metal: 0.8 }));
                addPrim(root, 'box', [-0.2, 0, -0.68], [0.16, 0.28, 1.5], null, col, M(col, { metal: 0.7 }));
                addPrim(root, 'box', [0.2, 0, -0.68], [0.16, 0.28, 1.5], null, col, M(col, { metal: 0.7 }));
                addPrim(root, 'box', [0, 0, -0.68], [0.14, 0.14, 1.45], null, '#00f2ff', M('#00f2ff', { emissive: '#00f2ff', emissiveIntensity: 2.6 }));
                break;
            }
            case 'confetti_cannon': {
                addPrim(root, 'cylinder', [0, 0.04, -0.1], [0.68, 1.25, 0.68], [90, 0, 0], col, M(col, { gloss: 0.7 }));
                addPrim(root, 'cylinder', [0, 0.04, -0.72], [0.88, 0.24, 0.88], [90, 0, 0], gold, M(gold, { metal: 0.7 }));
                addPrim(root, 'cylinder', [0, 0.04, 0.15], [0.72, 0.18, 0.72], [90, 0, 0], '#00d2d3', M('#00d2d3'));
                addPrim(root, 'box', [0, -0.35, 0.05], [0.75, 0.25, 0.75], null, dark, M(dark));
                break;
            }
            case 'potato_cannon': {
                addPrim(root, 'cylinder', [0, 0, 0.25], [0.66, 0.68, 0.66], [90, 0, 0], '#f5f6fa', M('#f5f6fa', { gloss: 0.5 }));
                addPrim(root, 'cylinder', [0, 0, -0.45], [0.36, 1.15, 0.36], [90, 0, 0], col, M(col));
                addPrim(root, 'sphere', [0, 0, -1.0], [0.42, 0.36, 0.48], null, '#b56c35', M('#b56c35'));
                break;
            }

            // ==================== RANDOM CHAOS ====================
            case 'toilet_thruster': {
                // Glossy porcelain throne + tank + jet flush!
                addPrim(root, 'cylinder', [0, -0.22, -0.05], [0.66, 0.52, 0.74], null, col, M(col, { gloss: 0.9 }));
                addPrim(root, 'cylinder', [0, 0.04, -0.08], [0.78, 0.14, 0.88], null, col, M(col, { gloss: 0.9 }));
                addPrim(root, 'cylinder', [0, 0.08, -0.08], [0.56, 0.08, 0.66], null, '#00a8ff', M('#00a8ff', { emissive: '#00a8ff', emissiveIntensity: 0.8 }));
                addPrim(root, 'box', [0, 0.36, 0.32], [0.76, 0.74, 0.34], null, col, M(col, { gloss: 0.9 }));
                addPrim(root, 'box', [0.44, 0.52, 0.28], [0.16, 0.08, 0.08], null, chrome, M(chrome, { metal: 0.9 }));
                const f = addPrim(root, 'cone', [0, -0.1, 1.0], [0.55, 1.2, 0.55], [90, 0, 0], '#00f2ff', M('#00f2ff', { emissive: '#00a8ff', emissiveIntensity: 2.5, opacity: 0.85 }));
                f.enabled = false;
                animParts.flames.push(f);
                break;
            }
            case 'rubber_duck': {
                addPrim(root, 'sphere', [0, -0.06, 0.08], [0.95, 0.78, 1.15], null, col, M(col, { gloss: 0.7 }));
                addPrim(root, 'sphere', [0, 0.46, -0.32], [0.62, 0.62, 0.62], null, col, M(col, { gloss: 0.7 }));
                addPrim(root, 'box', [0, 0.40, -0.68], [0.36, 0.16, 0.32], null, '#ff6b35', M('#ff6b35'));
                addPrim(root, 'sphere', [-0.18, 0.56, -0.54], [0.11, 0.11, 0.11], null, '#111111', M('#111111'));
                addPrim(root, 'sphere', [0.18, 0.56, -0.54], [0.11, 0.11, 0.11], null, '#111111', M('#111111'));
                addPrim(root, 'box', [-0.52, 0.0, 0.08], [0.16, 0.38, 0.65], [0, 0, 15], col, M(col));
                addPrim(root, 'box', [0.52, 0.0, 0.08], [0.16, 0.38, 0.65], [0, 0, -15], col, M(col));
                break;
            }
            case 'shopping_cart_cage': {
                addPrim(root, 'box', [0, -0.42, 0], [0.94, 0.1, 0.94], null, chrome, M(chrome, { metal: 0.85 }));
                const bars = [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]];
                bars.forEach(b => addPrim(root, 'cylinder', [b[0], 0, b[1]], [0.06, 0.9, 0.06], null, chrome, M(chrome, { metal: 0.9 })));
                addPrim(root, 'box', [0, 0.44, 0.45], [0.96, 0.1, 0.12], null, '#e84118', M('#e84118'));
                addPrim(root, 'box', [0, 0.44, -0.45], [0.94, 0.06, 0.06], null, chrome, M(chrome, { metal: 0.9 }));
                addPrim(root, 'box', [-0.45, 0.44, 0], [0.06, 0.06, 0.94], null, chrome, M(chrome, { metal: 0.9 }));
                addPrim(root, 'box', [0.45, 0.44, 0], [0.06, 0.06, 0.94], null, chrome, M(chrome, { metal: 0.9 }));
                break;
            }
            case 'spring_boxing_glove': {
                addPrim(root, 'box', [0, 0, 0.32], [0.72, 0.72, 0.32], null, dark, M(dark, { metal: 0.7 }));
                addPrim(root, 'cylinder', [0, 0, -0.05], [0.18, 0.65, 0.18], [90, 0, 0], chrome, M(chrome, { metal: 0.9 }));
                addPrim(root, 'sphere', [0, 0.04, -0.55], [0.76, 0.68, 0.76], null, col, M(col, { gloss: 0.6 }));
                addPrim(root, 'sphere', [-0.34, -0.1, -0.45], [0.3, 0.3, 0.36], null, col, M(col, { gloss: 0.6 }));
                break;
            }
            case 'tnt_barrel': {
                addPrim(root, 'cylinder', [0, 0, 0], [0.82, 0.96, 0.82], null, col, M(col));
                addPrim(root, 'cylinder', [0, 0, 0], [0.86, 0.24, 0.86], null, '#f5f6fa', M('#f5f6fa'));
                addPrim(root, 'cylinder', [0, 0.46, 0], [0.85, 0.08, 0.85], null, dark, M(dark));
                addPrim(root, 'cylinder', [0, -0.46, 0], [0.85, 0.08, 0.85], null, dark, M(dark));
                addPrim(root, 'sphere', [0, 0.6, 0], [0.18, 0.18, 0.18], null, '#fbc531', M('#fbc531', { emissive: '#ff9f43', emissiveIntensity: 2.5 }));
                break;
            }
            case 'disco_ball': {
                addPrim(root, 'cylinder', [0, -0.38, 0], [0.22, 0.26, 0.22], null, chrome, M(chrome, { metal: 0.9 }));
                const ball = new pc.Entity('discoSpin');
                ball.setLocalPosition(0, 0.08, 0);
                addPrim(ball, 'sphere', [0, 0, 0], [0.92, 0.92, 0.92], null, chrome, M(chrome, { metal: 0.95, gloss: 0.98 }));
                const dCols = ['#ff6bcb', '#00f2ff', '#fbc531', '#4cd137'];
                dCols.forEach((dc, i) => {
                    const a = i * 90 * Math.PI / 180;
                    addPrim(ball, 'box', [Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45], [0.16, 0.16, 0.16], null, dc, M(dc, { emissive: dc, emissiveIntensity: 2.2 }));
                });
                root.addChild(ball);
                animParts.spinners.push({ entity: ball, axis: 'y', speed: 220 });
                break;
            }
            case 'cheese_wedge': {
                addPrim(root, 'box', [0, -0.28, 0], [0.96, 0.4, 0.98], null, col, M(col));
                addPrim(root, 'box', [0, 0.04, 0.18], [0.94, 0.36, 0.65], [28, 0, 0], col, M(col));
                addPrim(root, 'sphere', [-0.25, 0.0, -0.1], [0.22, 0.22, 0.22], null, '#c98a10', M('#c98a10'));
                addPrim(root, 'sphere', [0.22, -0.1, 0.18], [0.28, 0.28, 0.28], null, '#c98a10', M('#c98a10'));
                addPrim(root, 'sphere', [0.05, 0.12, 0.3], [0.2, 0.2, 0.2], null, '#c98a10', M('#c98a10'));
                break;
            }
            case 'banana_thruster': {
                addPrim(root, 'cylinder', [0, 0.02, 0], [0.46, 0.95, 0.46], [90, 0, 0], col, M(col, { gloss: 0.6 }));
                addPrim(root, 'cone', [0, 0.12, -0.64], [0.42, 0.48, 0.42], [-65, 0, 0], col, M(col));
                addPrim(root, 'cone', [0, 0.12, 0.64], [0.42, 0.48, 0.42], [65, 0, 0], '#5a3a18', M('#5a3a18'));
                const f = addPrim(root, 'cone', [0, 0.05, 1.25], [0.55, 1.2, 0.55], [90, 0, 0], '#fbc531', M('#fbc531', { emissive: '#ff9f43', emissiveIntensity: 2.5, opacity: 0.88 }));
                f.enabled = false;
                animParts.flames.push(f);
                break;
            }
            default: {
                addPrim(root, 'box', [0, 0, 0], [0.98, 0.98, 0.98], null, col, M(col));
            }
        }

        root._animParts = animParts;
        return root;
    }

    // ==================== 10 READY-TO-DRIVE PRESETS ====================
    function b(x, y, z, id, color, rot) {
        const o = { x, y, z, id };
        if (color) o.color = color;
        if (rot) o.rot = rot;
        return o;
    }

    const PRESETS = [
        {
            id: 'arcade_supercar',
            name: 'Hyper Arcade Supercar',
            tag: 'CAR',
            desc: 'Crazy Cars arcade handling + twin jets + GT spoiler + nose miniguns!',
            blocks: [
                b(0, 1, 0, 'pilot_seat', '#e84118'),
                b(0, 1, -1, 'chassis_block', '#e84118'),
                b(0, 1, -2, 'wedge_block', '#e84118'),
                b(0, 1, 1, 'chassis_block', '#e84118'),
                b(0, 1, 2, 'chassis_block', '#e84118'),
                b(-1, 1, 0, 'half_slab', '#2f3640'),
                b(1, 1, 0, 'half_slab', '#2f3640'),
                b(-1, 1, -1, 'racing_slick', '#fbc531'),
                b(1, 1, -1, 'racing_slick', '#fbc531'),
                b(-1, 1, 2, 'racing_slick', '#fbc531'),
                b(1, 1, 2, 'racing_slick', '#fbc531'),
                b(0, 2, 2, 'spoiler_wing', '#e84118'),
                b(-1, 1, 3, 'jet_turbine', '#718093'),
                b(1, 1, 3, 'jet_turbine', '#718093'),
                b(0, 1, 3, 'rocket_booster', '#f5f6fa'),
                b(-1, 2, -1, 'minigun', '#fbc531'),
                b(1, 2, -1, 'minigun', '#fbc531'),
                b(0, 2, -1, 'glass_canopy', '#00d2d3')
            ]
        },
        {
            id: 'supersonic_jet',
            name: 'Supersonic Stunt Jet',
            tag: 'PLANE',
            desc: 'Delta wings, nose prop, triple afterburners & wing railguns! Smooth arcade flight.',
            blocks: [
                b(0, 1, 0, 'pilot_seat', '#00a8ff'),
                b(0, 2, 0, 'glass_canopy', '#00d2d3'),
                b(0, 1, -1, 'chassis_block', '#f5f6fa'),
                b(0, 1, -2, 'wedge_block', '#00a8ff'),
                b(0, 1, -3, 'propeller_engine', '#e84118'),
                b(0, 1, 1, 'chassis_block', '#f5f6fa'),
                b(0, 1, 2, 'gyro_stabilizer', '#fbc531'),
                b(0, 1, 3, 'super_rocket', '#e84118'),
                b(0, 2, 2, 'tail_fin', '#e84118'),
                b(-1, 1, 0, 'delta_wing', '#f5f6fa'),
                b(1, 1, 0, 'delta_wing', '#f5f6fa'),
                b(-3, 1, 0, 'wing_panel', '#00a8ff'),
                b(3, 1, 0, 'wing_panel', '#00a8ff'),
                b(-2, 1, 1, 'control_flap', '#fbc531'),
                b(2, 1, 1, 'control_flap', '#fbc531'),
                b(-1, 1, 2, 'jet_turbine', '#718093'),
                b(1, 1, 2, 'jet_turbine', '#718093'),
                b(-2, 1, -1, 'railgun', '#00a8ff'),
                b(2, 1, -1, 'railgun', '#00a8ff'),
                b(0, 0, -2, 'arcade_wheel', '#2f3640'),
                b(-1, 0, 1, 'arcade_wheel', '#2f3640'),
                b(1, 0, 1, 'arcade_wheel', '#2f3640')
            ]
        },
        {
            id: 'hydrofoil_boat',
            name: 'Hydrofoil Speedboat',
            tag: 'BOAT',
            desc: 'V-hull + pontoons + hydrofoils + outboard motors + wind sail + lucky duck!',
            blocks: [
                b(0, 1, 0, 'pilot_seat', '#00a8ff'),
                b(0, 1, -1, 'boat_hull', '#f5f6fa'),
                b(0, 1, -2, 'wedge_block', '#00a8ff'),
                b(0, 1, 1, 'boat_hull', '#f5f6fa'),
                b(0, 1, 2, 'boat_hull', '#f5f6fa'),
                b(-1, 1, -1, 'boat_hull', '#f5f6fa'),
                b(1, 1, -1, 'boat_hull', '#f5f6fa'),
                b(-1, 1, 0, 'pontoon_float', '#ff6b35'),
                b(1, 1, 0, 'pontoon_float', '#ff6b35'),
                b(-1, 1, 1, 'pontoon_float', '#ff6b35'),
                b(1, 1, 1, 'pontoon_float', '#ff6b35'),
                b(-1, 0, 0, 'hydrofoil_wing', '#00d2d3'),
                b(1, 0, 0, 'hydrofoil_wing', '#00d2d3'),
                b(-1, 1, 2, 'outboard_motor', '#273c75'),
                b(1, 1, 2, 'outboard_motor', '#273c75'),
                b(0, 1, 3, 'jet_turbine', '#00a8ff'),
                b(0, 2, 1, 'sail_mast', '#f5f6fa'),
                b(0, 2, -2, 'rubber_duck', '#fbc531'),
                b(-1, 2, -1, 'tank_cannon', '#2f3640'),
                b(1, 2, -1, 'tank_cannon', '#2f3640')
            ]
        },
        {
            id: 'santa_rocket_sled',
            name: 'Santa Rocket Sleigh',
            tag: 'SLED',
            desc: 'Ice blades + sled runners + twin Robo-Reindeer + Saturn booster + confetti mortar!',
            blocks: [
                b(0, 1, 0, 'pilot_seat', '#e84118'),
                b(0, 1, -1, 'chassis_block', '#e84118'),
                b(0, 1, 1, 'chassis_block', '#e84118'),
                b(-1, 1, 0, 'santa_sleigh_rail', '#e84118'),
                b(1, 1, 0, 'santa_sleigh_rail', '#e84118'),
                b(-1, 1, -1, 'santa_sleigh_rail', '#e84118'),
                b(1, 1, -1, 'santa_sleigh_rail', '#e84118'),
                b(-1, 0, -1, 'sled_runner', '#ff6b35'),
                b(1, 0, -1, 'sled_runner', '#ff6b35'),
                b(-1, 0, 1, 'ice_blade', '#dcdde1'),
                b(1, 0, 1, 'ice_blade', '#dcdde1'),
                b(-1, 1, -2, 'reindeer_thruster', '#c27c38'),
                b(1, 1, -2, 'reindeer_thruster', '#c27c38'),
                b(0, 1, -2, 'snow_plow', '#fbc531'),
                b(0, 1, 2, 'super_rocket', '#e84118'),
                b(-1, 2, 1, 'firework_pack', '#e84393'),
                b(1, 2, 1, 'firework_pack', '#e84393'),
                b(0, 2, 1, 'confetti_cannon', '#e84393')
            ]
        },
        {
            id: 'alien_ufo',
            name: 'Alien Saucer UFO',
            tag: 'ALIEN',
            desc: 'Anti-Gravity cores, Warp Drives, Tractor Beam & Alien Plasma Blasters!',
            blocks: [
                b(0, 1, 0, 'pilot_seat', '#2ecc71'),
                b(0, 2, 0, 'glass_canopy', '#00ff88'),
                b(0, 1, 1, 'alien_antigrav', '#2ecc71'),
                b(0, 1, -1, 'alien_antigrav', '#2ecc71'),
                b(-1, 1, 0, 'alien_ufo_disc', '#718093'),
                b(1, 1, 0, 'alien_ufo_disc', '#718093'),
                b(-1, 1, -1, 'alien_ufo_disc', '#718093'),
                b(1, 1, -1, 'alien_ufo_disc', '#718093'),
                b(-1, 1, 1, 'alien_ufo_disc', '#718093'),
                b(1, 1, 1, 'alien_ufo_disc', '#718093'),
                b(-2, 1, 0, 'hover_thruster', '#00d2d3'),
                b(2, 1, 0, 'hover_thruster', '#00d2d3'),
                b(0, 1, 2, 'alien_warp_drive', '#9c88ff'),
                b(-1, 1, 2, 'alien_warp_drive', '#9c88ff'),
                b(1, 1, 2, 'alien_warp_drive', '#9c88ff'),
                b(0, 0, 0, 'alien_abductor', '#2ecc71'),
                b(-1, 2, -1, 'alien_plasma_cannon', '#2ecc71'),
                b(1, 2, -1, 'alien_plasma_cannon', '#2ecc71'),
                b(0, 2, 1, 'gyro_stabilizer', '#fbc531')
            ]
        },
        {
            id: 'recoil_dragster',
            name: 'Recoil Cannon Dragster',
            tag: 'RECOIL',
            desc: 'Backward Railguns + Cannons + Miniguns! Hold F (Fire) to hit 1,200+ km/h on RECOIL ALONE!',
            blocks: [
                b(0, 1, 0, 'pilot_seat', '#fbc531'),
                b(0, 1, -1, 'wedge_block', '#fbc531'),
                b(0, 1, -2, 'wedge_block', '#e84118'),
                b(0, 1, 1, 'gyro_stabilizer', '#fbc531'),
                b(-1, 1, -1, 'racing_slick', '#e84118'),
                b(1, 1, -1, 'racing_slick', '#e84118'),
                b(-1, 1, 1, 'racing_slick', '#e84118'),
                b(1, 1, 1, 'racing_slick', '#e84118'),
                // Backward-facing weapons (rot [0,180,0] shoots +Z backward, propelling vehicle -Z forward!)
                b(-1, 1, 2, 'railgun', '#00a8ff', [0, 180, 0]),
                b(1, 1, 2, 'railgun', '#00a8ff', [0, 180, 0]),
                b(0, 1, 2, 'tank_cannon', '#2f3640', [0, 180, 0]),
                b(-1, 2, 1, 'tank_cannon', '#2f3640', [0, 180, 0]),
                b(1, 2, 1, 'tank_cannon', '#2f3640', [0, 180, 0]),
                b(-2, 1, 1, 'minigun', '#fbc531', [0, 180, 0]),
                b(2, 1, 1, 'minigun', '#fbc531', [0, 180, 0]),
                b(0, 2, 2, 'spoiler_wing', '#e84118')
            ]
        },
        {
            id: 'pvp_tank',
            name: 'Demolition PvP Tank',
            tag: 'COMBAT',
            desc: 'Titanium armor, tank treads, spiked ram, dual missile pods & heavy railgun!',
            blocks: [
                b(0, 1, 0, 'pilot_seat', '#4cd137'),
                b(0, 1, -1, 'armored_block', '#2f3640'),
                b(-1, 1, -1, 'armored_block', '#2f3640'),
                b(1, 1, -1, 'armored_block', '#2f3640'),
                b(-1, 1, 0, 'armored_block', '#2f3640'),
                b(1, 1, 0, 'armored_block', '#2f3640'),
                b(0, 1, 1, 'armored_block', '#2f3640'),
                b(-1, 1, 1, 'armored_block', '#2f3640'),
                b(1, 1, 1, 'armored_block', '#2f3640'),
                b(0, 1, -2, 'bumper_ram', '#718093'),
                b(-1, 1, -2, 'bumper_ram', '#718093'),
                b(1, 1, -2, 'bumper_ram', '#718093'),
                b(-2, 1, -1, 'tank_tread', '#4cd137'),
                b(2, 1, -1, 'tank_tread', '#4cd137'),
                b(-2, 1, 1, 'tank_tread', '#4cd137'),
                b(2, 1, 1, 'tank_tread', '#4cd137'),
                b(0, 2, -1, 'tank_cannon', '#2f3640'),
                b(-1, 2, 0, 'rocket_launcher', '#4cd137'),
                b(1, 2, 0, 'rocket_launcher', '#4cd137'),
                b(0, 2, 1, 'railgun', '#00a8ff'),
                b(-1, 1, 2, 'rocket_booster', '#ff6b35'),
                b(1, 1, 2, 'rocket_booster', '#ff6b35')
            ]
        },
        {
            id: 'flying_toilet',
            name: 'Turbo Flying Toilet',
            tag: 'CHAOS',
            desc: 'Porcelain jet throne, balloons, bananas, rubber duck, disco ball & spud cannons!',
            blocks: [
                b(0, 1, 0, 'pilot_seat', '#f5f6fa'),
                b(0, 1, 1, 'toilet_thruster', '#f5f6fa'),
                b(0, 1, -1, 'shopping_cart_cage', '#dcdde1'),
                b(0, 2, -1, 'rubber_duck', '#fbc531'),
                b(-1, 1, 0, 'cheese_wedge', '#fbc531'),
                b(1, 1, 0, 'cheese_wedge', '#fbc531'),
                b(-2, 1, 0, 'wing_panel', '#ff6bcb'),
                b(2, 1, 0, 'wing_panel', '#ff6bcb'),
                b(-1, 1, 1, 'banana_thruster', '#fbc531'),
                b(1, 1, 1, 'banana_thruster', '#fbc531'),
                b(-1, 2, 1, 'hot_air_balloon', '#ff6b35'),
                b(1, 2, 1, 'hot_air_balloon', '#00d2d3'),
                b(0, 2, 1, 'disco_ball', '#dcdde1'),
                b(-1, 2, -1, 'potato_cannon', '#ff9f43'),
                b(1, 2, -1, 'confetti_cannon', '#e84393'),
                b(-1, 0, 0, 'sled_runner', '#ff6b35'),
                b(1, 0, 0, 'sled_runner', '#ff6b35')
            ]
        },
        {
            id: 'vtol_chopper',
            name: 'VTOL Attack Chopper',
            tag: 'VTOL',
            desc: 'Dual helicopter rotors, hover thrusters, miniguns & quad missile pods!',
            blocks: [
                b(0, 1, 0, 'pilot_seat', '#273c75'),
                b(0, 2, 0, 'glass_canopy', '#00d2d3'),
                b(0, 1, -1, 'wedge_block', '#273c75'),
                b(0, 1, 1, 'gyro_stabilizer', '#fbc531'),
                b(0, 1, 2, 'chassis_block', '#273c75'),
                b(0, 1, 3, 'tail_fin', '#e84118'),
                b(0, 2, 1, 'helicopter_rotor', '#2f3640'),
                b(0, 2, -1, 'helicopter_rotor', '#2f3640'),
                b(-1, 1, 1, 'jet_turbine', '#718093'),
                b(1, 1, 1, 'jet_turbine', '#718093'),
                b(-1, 1, 0, 'rocket_launcher', '#4cd137'),
                b(1, 1, 0, 'rocket_launcher', '#4cd137'),
                b(-1, 1, -1, 'minigun', '#fbc531'),
                b(1, 1, -1, 'minigun', '#fbc531'),
                b(-1, 0, 0, 'sled_runner', '#2f3640'),
                b(1, 0, 0, 'sled_runner', '#2f3640')
            ]
        },
        {
            id: 'hover_monster',
            name: 'Hover Monster Smasher',
            tag: 'MONSTER',
            desc: 'Monster tires + VTOL hover jets + jump pistons + boxing gloves & TNT!',
            blocks: [
                b(0, 1, 0, 'pilot_seat', '#ff6b35'),
                b(0, 1, -1, 'chassis_block', '#ff6b35'),
                b(0, 1, 1, 'chassis_block', '#ff6b35'),
                b(-1, 1, 0, 'hover_thruster', '#00a8ff'),
                b(1, 1, 0, 'hover_thruster', '#00a8ff'),
                b(0, 0, 0, 'spring_jumper', '#fbc531'),
                b(-2, 1, -1, 'monster_wheel', '#ff6b35'),
                b(2, 1, -1, 'monster_wheel', '#ff6b35'),
                b(-2, 1, 1, 'monster_wheel', '#ff6b35'),
                b(2, 1, 1, 'monster_wheel', '#ff6b35'),
                b(0, 1, -2, 'snow_plow', '#fbc531'),
                b(-1, 2, -1, 'spring_boxing_glove', '#e84118'),
                b(1, 2, -1, 'spring_boxing_glove', '#e84118'),
                b(0, 2, 1, 'tnt_barrel', '#e84118'),
                b(-1, 1, 2, 'super_rocket', '#e84118'),
                b(1, 1, 2, 'super_rocket', '#e84118')
            ]
        }
    ];

    // Schema of editable per-part properties for the Builder's Individual Part Editor (Configure tool!)
    function getEditableFields(partId) {
        const d = PARTS[partId];
        if (!d) return [];
        const fields = [];
        const add = (key, label, min, max, step, defVal) => {
            fields.push({ key, label, type: 'range', min, max, step, def: defVal });
        };

        // Propulsion / Thrusters
        if (d.thruster) {
            add('thrustPower', '🚀 Thrust Power', 0, 1500, 10, d.thrustPower || 80);
            fields.push({
                key: 'thrustMode',
                label: '⚡ Activation',
                type: 'select',
                def: d.thrustMode || 'boost',
                options: [
                    { value: 'boost', label: 'Engines / Boost Key' },
                    { value: 'throttle', label: 'Throttle (W/S)' },
                    { value: 'always', label: 'Always On!' },
                    { value: 'water', label: 'Water Only' }
                ]
            });
            fields.push({ key: 'customKey', label: '⌨️ Custom Keybind', type: 'keybind', def: '' });
            fields.push({
                key: 'keyToggle',
                label: '🔄 Key Behavior',
                type: 'select',
                def: false,
                options: [
                    { value: false, label: 'Hold Key' },
                    { value: true, label: 'Toggle ON / OFF' }
                ]
            });
            if (d.liftBonus) add('liftBonus', '⬆️ Lift Bonus', 0, 100, 2, d.liftBonus);
        }
        // Weapons (Recoil, Damage, Fire Rate, Shot Speed, Blast!)
        if (d.weapon) {
            fields.push({ key: 'customKey', label: '⌨️ Custom Fire Key', type: 'keybind', def: '' });
            fields.push({
                key: 'keyToggle',
                label: '🔄 Key Behavior',
                type: 'select',
                def: false,
                options: [
                    { value: false, label: 'Hold Key' },
                    { value: true, label: 'Toggle Auto-Fire' }
                ]
            });
            add('recoil', '💨 Recoil Force', 0, 500, 5, d.recoil || 30);
            add('damage', '💥 Damage', 5, 500, 5, d.damage || 30);
            add('fireRate', '🔥 Fire Rate (/s)', 0.2, 25, 0.2, d.fireRate || 2);
            add('projSpeed', '⚡ Shot Speed', 30, 500, 10, d.projSpeed || 140);
            add('blastRadius', '💣 Blast Radius', 0.5, 18, 0.5, d.blastRadius || 2.5);
        }
        // Wheels
        if (d.wheel) {
            add('wheelPower', '🛞 Wheel Power', 10, 250, 5, d.wheelPower || 40);
            add('wheelGrip', '🧲 Grip', 0.2, 4.0, 0.1, d.wheelGrip || 1.1);
        }
        // Sleds
        if (d.sled) {
            add('sledDrive', '🛷 Sled Power', 0, 180, 5, d.sledDrive || 24);
            add('sledGlide', '❄️ Glide Speed', 0.4, 4.5, 0.1, d.sledGlide || 1.2);
        }
        // Wings & Aero
        if (d.wing) {
            add('wingLift', '🪽 Wing Lift', 0, 18, 0.2, d.wingLift || 2.0);
            add('controlAuthority', '🎚️ Flight Control', 0, 8, 0.2, d.controlAuthority || 0.8);
        }
        if (d.rotor) {
            add('rotorLift', '🚁 Rotor Lift', 10, 350, 5, d.rotorLift || 65);
            fields.push({ key: 'customKey', label: '⌨️ Custom Rotor Key', type: 'keybind', def: '' });
            fields.push({
                key: 'keyToggle',
                label: '🔄 Key Behavior',
                type: 'select',
                def: false,
                options: [
                    { value: false, label: 'Hold Key' },
                    { value: true, label: 'Toggle ON / OFF' }
                ]
            });
        }
        if (d.hoverJet) {
            add('hoverHeight', '📏 Hover Height', 1, 15, 0.5, d.hoverHeight || 3.4);
            add('hoverPower', '⬇️ Hover Power', 10, 300, 5, d.hoverPower || 62);
            fields.push({ key: 'customKey', label: '⌨️ Custom Hover Key', type: 'keybind', def: '' });
            fields.push({
                key: 'keyToggle',
                label: '🔄 Key Behavior',
                type: 'select',
                def: true,
                options: [
                    { value: false, label: 'Hold Key' },
                    { value: true, label: 'Toggle ON / OFF' }
                ]
            });
        }
        if (d.jumper) {
            fields.push({ key: 'customKey', label: '⌨️ Custom Jump Key', type: 'keybind', def: '' });
            add('jumpImpulse', '🦘 Jump Power', 10, 250, 5, d.jumpImpulse || 44);
            add('cooldown', '⏱️ Cooldown (s)', 0.2, 4.0, 0.1, d.cooldown || 1.2);
        }
        if (d.buoyancy) add('buoyancy', '🌊 Buoyancy', 0, 300, 5, d.buoyancy);
        if (d.hydrofoilLift) add('hydrofoilLift', '🏄 Hydrofoil Lift', 0, 18, 0.5, d.hydrofoilLift);
        if (d.sailPower) add('sailPower', '⛵ Wind Sail Power', 0, 200, 5, d.sailPower);
        if (d.antiGrav) add('antiGrav', '🛸 Anti-Gravity', 0, 1.5, 0.05, d.antiGrav);
        if (d.balloonLift) add('balloonLift', '🎈 Balloon Lift', 0, 150, 5, d.balloonLift);
        if (d.gyroPower) add('gyroPower', '🧭 Gyro Power', 0, 10, 0.2, d.gyroPower);
        if (d.downforce) add('downforce', '🏎️ Downforce', 0, 15, 0.5, d.downforce);
        if (d.ramDamage) add('ramDamage', '🔱 Ram Damage', 10, 400, 10, d.ramDamage);
        if (d.beamForce) {
            fields.push({ key: 'customKey', label: '⌨️ Custom Beam Key', type: 'keybind', def: '' });
            add('beamForce', '👽 Beam Force', 10, 300, 10, d.beamForce);
        }

        if (d.isDummySeat) {
            fields.push({
                key: 'seatbelt',
                label: '🔗 Attach to Chair',
                type: 'select',
                def: false,
                options: [
                    { value: false, label: 'Unbuckled (Can Fall Out!)' },
                    { value: true, label: 'Attached (Locked to Chair)' }
                ]
            });
            add('ejectForce', '💥 Eject G-Threshold', 8, 80, 2, d.ejectForce || 26);
        }

        // Universal stats on every block
        fields.push({
            key: 'hidden',
            label: '👁️ Visibility',
            type: 'select',
            def: false,
            options: [
                { value: false, label: 'Visible' },
                { value: true, label: 'Hidden When Driving' }
            ]
        });
        add('hp', '🛡️ Durability (HP)', 10, 1500, 10, d.hp || 90);
        add('mass', '⚖️ Density / Mass', 0.1, 50, 0.1, d.mass || 1.0);
        return fields;
    }

    function analyzeBlueprint(blocks) {
        let mass = 0, hp = 0, wheels = 0, sleds = 0, wings = 0, buoyancy = 0;
        let thrust = 0, weapons = 0, recoil = 0, antiGrav = 0, rotors = 0;
        for (const blk of blocks) {
            const base = PARTS[blk.id];
            if (!base) continue;
            const d = blk.props ? Object.assign({}, base, blk.props) : base;
            const m = d.mass || 1;
            mass += m;
            hp += d.hp || 80;
            if (d.wheel) wheels++;
            if (d.sled) sleds++;
            if (d.wing) wings += (d.wingLift || 1);
            // Effective buoyancy includes natural float of low-density blocks & sink of dense blocks
            const natFloat = m < 1.0 ? (1.0 - m) * 34 : (m > 1.5 ? -(m - 1.5) * 14 : 0);
            buoyancy += (d.buoyancy || 0) + natFloat;
            if (d.thruster) thrust += (d.thrustPower || 0);
            if (d.rotor) rotors++;
            if (d.antiGrav) antiGrav += d.antiGrav;
            if (d.weapon) { weapons++; recoil += (d.recoil || 0) * Math.min(d.fireRate || 1, 4); }
        }
        const avgDensity = blocks.length ? +(mass / blocks.length).toFixed(2) : 1.0;
        const badges = [];
        if (wheels >= 2) badges.push('🚗 CAR');
        if (wings >= 3 || rotors >= 1 || antiGrav >= 0.4) badges.push('✈️ FLYER');
        if (buoyancy >= 45) badges.push('🚤 BOAT');
        if (sleds >= 2) badges.push('🛷 SLED');
        if (weapons >= 1) badges.push('💥 ARMED');
        if (antiGrav >= 0.4) badges.push('🛸 ALIEN');
        if (avgDensity >= 4.0) badges.push('🪨 HEAVY');
        else if (blocks.length >= 2 && avgDensity <= 0.45) badges.push('🪶 FEATHER');
        if (!badges.length) badges.push('🔧 CONTRAPTION');
        const massNorm = Math.max(1.2, 4.2 * Math.pow(Math.max(1, mass) / 14, 0.72));
        const estSpeed = Math.round(Math.min(2500, 110 + (thrust * 2.6 + recoil * 0.9 + wheels * 22 + sleds * 18) / massNorm));
        return {
            count: blocks.length,
            mass: +mass.toFixed(1),
            avgDensity,
            hp: Math.round(hp),
            wheels, sleds, wings: +wings.toFixed(1), buoyancy: Math.round(buoyancy), thrust: Math.round(thrust),
            weapons, recoil: Math.round(recoil), antiGrav: +antiGrav.toFixed(2),
            badges, estSpeed
        };
    }

    // 6 Stock Car Attachment Kits (positioned to bolt straight onto any original Crazy Cars stock car!)
    // Stock car occupies roughly x in [-1..1], y in [0..1], z in [-2..2]
    const STOCK_ATTACH_PRESETS = [
        {
            id: 'stock_rocket_gunner',
            name: 'Rocket & Minigun Stock Kit',
            tag: 'STOCK KIT',
            desc: 'Bolts twin afterburners, Saturn booster, GT wing & roof miniguns straight onto your stock car!',
            blocks: [
                b(-1, 1, 3, 'jet_turbine', '#718093'),
                b(1, 1, 3, 'jet_turbine', '#718093'),
                b(0, 1, 3, 'super_rocket', '#e84118'),
                b(0, 2, 2, 'spoiler_wing', '#e84118'),
                b(-1, 2, -1, 'minigun', '#fbc531'),
                b(1, 2, -1, 'minigun', '#fbc531'),
                b(0, 1, -3, 'bumper_ram', '#718093')
            ]
        },
        {
            id: 'stock_flying_car',
            name: 'Flying Wings Stock Car',
            tag: 'STOCK PLANE',
            desc: 'Straps delta wings, tail fin, nose prop & twin jets onto your stock car so ANY stock car flies!',
            blocks: [
                b(-2, 1, 0, 'delta_wing', '#00a8ff'),
                b(2, 1, 0, 'delta_wing', '#00a8ff'),
                b(-3, 1, 0, 'wing_panel', '#f5f6fa'),
                b(3, 1, 0, 'wing_panel', '#f5f6fa'),
                b(0, 2, 2, 'tail_fin', '#e84118'),
                b(0, 2, 0, 'gyro_stabilizer', '#fbc531'),
                b(0, 1, -3, 'propeller_engine', '#e84118'),
                b(-1, 1, 3, 'jet_turbine', '#718093'),
                b(1, 1, 3, 'jet_turbine', '#718093'),
                b(-2, 1, -1, 'alien_plasma_cannon', '#2ecc71'),
                b(2, 1, -1, 'alien_plasma_cannon', '#2ecc71')
            ]
        },
        {
            id: 'stock_boat_car',
            name: 'Amphibious Boat Stock Car',
            tag: 'STOCK BOAT',
            desc: 'Side pontoons, submerged hydrofoils, outboard motors, wind sail & lucky hood duck!',
            blocks: [
                b(-2, 0, -1, 'pontoon_float', '#ff6b35'),
                b(2, 0, -1, 'pontoon_float', '#ff6b35'),
                b(-2, 0, 1, 'pontoon_float', '#ff6b35'),
                b(2, 0, 1, 'pontoon_float', '#ff6b35'),
                b(-2, 0, 0, 'hydrofoil_wing', '#00d2d3'),
                b(2, 0, 0, 'hydrofoil_wing', '#00d2d3'),
                b(-1, 0, 3, 'outboard_motor', '#273c75'),
                b(1, 0, 3, 'outboard_motor', '#273c75'),
                b(0, 2, 1, 'sail_mast', '#f5f6fa'),
                b(0, 2, -2, 'rubber_duck', '#fbc531'),
                b(-1, 2, -1, 'tank_cannon', '#2f3640'),
                b(1, 2, -1, 'tank_cannon', '#2f3640')
            ]
        },
        {
            id: 'stock_santa_sled',
            name: 'Robo-Reindeer Sled Stock Kit',
            tag: 'STOCK SLED',
            desc: 'Skis, ice blades, snow plow, twin Robo-Reindeer & firework boosters on your stock car!',
            blocks: [
                b(-2, 0, -1, 'sled_runner', '#ff6b35'),
                b(2, 0, -1, 'sled_runner', '#ff6b35'),
                b(-2, 0, 1, 'ice_blade', '#dcdde1'),
                b(2, 0, 1, 'ice_blade', '#dcdde1'),
                b(0, 1, -3, 'snow_plow', '#fbc531'),
                b(-1, 1, -3, 'reindeer_thruster', '#c27c38'),
                b(1, 1, -3, 'reindeer_thruster', '#c27c38'),
                b(-1, 2, 2, 'firework_pack', '#e84393'),
                b(1, 2, 2, 'firework_pack', '#e84393'),
                b(0, 2, 1, 'confetti_cannon', '#e84393')
            ]
        },
        {
            id: 'stock_alien_kit',
            name: 'Alien UFO Tech Stock Kit',
            tag: 'STOCK ALIEN',
            desc: 'Roof anti-grav cores, UFO discs, warp drives, tractor beam & plasma blasters!',
            blocks: [
                b(0, 2, 0, 'alien_antigrav', '#2ecc71'),
                b(0, 2, 1, 'alien_antigrav', '#2ecc71'),
                b(-2, 1, 0, 'alien_ufo_disc', '#718093'),
                b(2, 1, 0, 'alien_ufo_disc', '#718093'),
                b(-1, 1, 3, 'alien_warp_drive', '#9c88ff'),
                b(1, 1, 3, 'alien_warp_drive', '#9c88ff'),
                b(0, 2, -1, 'alien_abductor', '#2ecc71'),
                b(-1, 2, -1, 'alien_plasma_cannon', '#2ecc71'),
                b(1, 2, -1, 'alien_plasma_cannon', '#2ecc71')
            ]
        },
        {
            id: 'stock_recoil_trunk',
            name: 'Recoil Cannon Trunk Stock Kit',
            tag: 'STOCK RECOIL',
            desc: '4 backward Railguns + 2 backward Tank Cannons + 2 backward Miniguns on your trunk! Hold F to fly!',
            blocks: [
                b(-1, 1, 3, 'railgun', '#00a8ff', [0, 180, 0]),
                b(1, 1, 3, 'railgun', '#00a8ff', [0, 180, 0]),
                b(-1, 2, 2, 'tank_cannon', '#2f3640', [0, 180, 0]),
                b(1, 2, 2, 'tank_cannon', '#2f3640', [0, 180, 0]),
                b(-2, 1, 2, 'minigun', '#fbc531', [0, 180, 0]),
                b(2, 1, 2, 'minigun', '#fbc531', [0, 180, 0]),
                b(0, 2, 1, 'toilet_thruster', '#f5f6fa'),
                b(0, 2, -1, 'disco_ball', '#dcdde1')
            ]
        }
    ];

    window.CC_PARTS = {
        CATEGORIES,
        PAINT_PALETTE,
        PARTS,
        PRESETS,
        STOCK_ATTACH_PRESETS,
        buildPartVisual,
        analyzeBlueprint,
        getEditableFields,
        getMat
    };
})();
