"""Seed training examples for the complaint classifier (category, text).
These bootstrap the model on day one; each college's own complaints are then
added on top, so the model adapts to how *your* students describe problems."""

SEED = {
    "electricity": [
        "No electricity in my room since morning", "Fan is not working in the classroom", "Tube light flickering in the corridor",
        "Power cut in hostel block B every evening", "Socket is sparking near the study table", "Switchboard broken in the lab",
        "Air conditioner not cooling in the seminar hall", "Light bulb fused in the washroom", "Short circuit in room 12",
        "Charging point not working in the library", "Street lights not working near the gate", "Exposed wires hanging from the ceiling",
        "Got an electric shock from the switch", "Lights are off in the whole corridor", "Inverter power backup failed during power cut",
        "Geyser not heating in the hostel", "Ceiling fan making loud noise and stopped",
    ],
    "water": [
        "No water in the bathroom", "Water supply is not working in the hostel", "Tap is leaking continuously", "Dirty yellow water coming from the tap",
        "Water cooler not working in the corridor", "Drinking water purifier is broken", "Overhead tank overflowing and water is wasted",
        "Low water pressure on the third floor", "Pipe burst and water is flooding the corridor", "Water leakage from the ceiling",
        "RO water filter is not giving water", "Water logging near the entrance after rain", "Tap handle broken and water keeps running",
        "Motor pump not working so there is no water supply", "No water in the washroom since yesterday", "Hostel bathroom has no water",
        "Tap is dripping in the washroom", "Water keeps dripping from the tap all night", "The tap in the bathroom keeps leaking",
    ],
    "wifi": [
        "Wifi is very slow in the library", "Internet not working in the hostel", "Unable to connect to the campus wifi",
        "Wifi keeps disconnecting every few minutes", "No network signal in the lab", "Router is down in block A",
        "Internet speed is terrible during the evening", "Wifi password is not working", "LAN port not working in the computer lab",
        "Wifi coverage is poor in my room", "Cannot access internet on my laptop on the campus network", "Wifi login page is not loading",
    ],
    "classroom": [
        "Projector is not working in the classroom", "Whiteboard is damaged in the lecture hall", "Smart board is not responding",
        "Microphone not working in the seminar hall", "Speakers in the auditorium have no sound", "Classroom door will not lock",
        "Lecture hall is too hot with no ventilation", "Projector screen is torn in room 204", "Computer in the lab is not starting",
        "Podium laptop is not connecting to the display", "Classroom windows are broken", "HDMI cable is missing in the classroom",
        "Projector in the seminar hall is not displaying anything",
    ],
    "washroom": [
        "Toilets are blocked and overflowing", "Washroom is very dirty and smells bad", "Flush is not working in the toilet",
        "Washroom door lock is broken", "Urinals are clogged", "Toilet seat is broken", "No soap or handwash in the washroom",
        "Washroom floor is slippery and wet", "Bathroom drain is clogged", "Mirror is broken in the washroom",
        "Foul smell coming from the restroom", "No dustbin in the girls washroom", "Shower head is broken in the bathroom",
        "Toilets in block C are blocked and dirty",
    ],
    "furniture": [
        "Chair is broken in the classroom", "Bench in the lab is damaged", "Study table is wobbling in my room", "Cupboard door has come off",
        "Bed frame is broken", "Desk drawer is stuck", "Mattress is torn and uncomfortable", "Chairs are missing in the library reading hall",
        "Table leg is broken", "Almirah lock is broken", "Cot is damaged", "Library shelf has collapsed", "Not enough benches in the lecture hall",
        "The bench in lab 3 is broken",
    ],
    "cleanliness": [
        "Dustbins are overflowing near the canteen", "Garbage has not been collected for three days", "Corridor is very dirty",
        "Stagnant water and mosquitoes near the hostel", "Cockroaches in the mess area", "Floor has not been swept in the classroom",
        "Bad smell from the garbage near the gate", "Litter and stray dogs around the ground", "Need pest control in the hostel",
        "Cobwebs and dust all over the lab", "Rats in the hostel room", "Spillage not cleaned in the corridor",
        "Playground is full of trash", "Sweeper has not come this week", "Dustbins overflowing with a bad smell",
    ],
    "security": [
        "Someone stole my bicycle from the parking", "No guard at the main gate at night", "Suspicious person roaming near the girls hostel",
        "CCTV camera is not working in the parking", "Outsiders entering the campus without ID checks", "Gate lock is broken and anyone can enter",
        "Theft in the hostel room", "Street lights are off near the girls hostel and we feel unsafe", "My laptop was stolen from the library",
        "Students fighting near the canteen", "Harassment by seniors near the ground", "Ragging complaint against seniors",
        "Stray dog attacked students near the hostel", "Parking area is unsafe at night", "Someone stole my phone from the classroom",
    ],
    "hostel_maintenance": [
        "Door lock of my hostel room is broken", "Window glass is cracked in the hostel room", "Ceiling paint is peeling off in the room",
        "Hostel room door will not close properly", "Hostel balcony railing is loose", "Window latch is broken in the hostel",
        "Hostel room needs repainting", "Hostel corridor wall has cracks", "Mosquito net on the hostel window is torn",
        "Hostel roof has cracks", "Hostel room window will not open", "Floor tiles are broken in the hostel corridor",
        "Hostel stairs railing is damaged", "Door lock broken in my hostel room",
    ],
    "other": [
        "I want to give some feedback about the campus", "Need information about something", "General query", "Not sure which category this belongs to",
        "Please look into this matter", "Request for a notice board in the corridor", "Bus timing is inconvenient", "Request to extend library hours",
        "Signboards on the campus map are confusing", "Suggestion to add more plants on campus",
    ],
}
