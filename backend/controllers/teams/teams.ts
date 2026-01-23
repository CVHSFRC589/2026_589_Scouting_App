function getAllTeams() {
    let exampleResponse = {
        teams: [
            { team: 589, name: "Falkon Robotics" },
            { team: 590, name: "Evil Falkon Robotics" },
        ]
    };

    return exampleResponse;
};

interface individualTeamData {
    team: Number,
    name: String,
    driverRatings: Number,
    vision: String,
    terrain: Number,
    intake: Number,
    personality?: Number,
    endgameStatuses: {
        disabled: Number,
        noShow: Number,
        malfunction: Number,
    },
    climbs: {
        notAttempted: Number,
        l1success: Number,
        l1fail: Number,
        l2success: Number,
        l2fail: Number,
        l3success: Number,
        l3fail: Number,
    },
    avgFuelScoredAuto: Number,
    avgFuelScoredTeleop: Number,
    avgFuelPassedAuto: Number,
    avgFuelPassedTeleop: Number,
    comments: Array<String>,
}

function calcRobotPersonality(data: individualTeamData) {
    
};

function getTeam(teamNumber: number) {
    let exampleResponse = {
        team: teamNumber,
        name: "Falkon Robotics",
        driverRatings: 5,
        vision: "Limelight",
        terrain: 1,
        intake: 1,
        endgameStatuses: {
            disabled: 0,
            noShow: 0,
            malfunction: 0,
        },
        climbs: {
            notAttempted: 0,
            l1success: 9,
            l1fail: 1,
            l2success: 0,
            l2fail: 0,
            l3success: 0,
            l3fail: 0,
        },
        avgFuelScoredAuto: 30,
        avgFuelScoredTeleop: 120,
        avgFuelPassedAuto: 0,
        avgFuelPassedTeleop: 0,
        comments: [
            "Vision system not reliable",
            "Great driver skills",
        ],
    };

    return exampleResponse;
}
export {
    getAllTeams,
    getTeam,
}