package handlers

import (
	"encoding/json"
	"testing"

	"go.mongodb.org/mongo-driver/bson"
)

func TestLeaderboardWeekValidAt(t *testing.T) {
	current := leaderboardWeek{2026, 2}
	for _, test := range []struct {
		week leaderboardWeek
		want bool
	}{
		{current, true},
		{leaderboardWeek{2026, 1}, true},
		{leaderboardWeek{2026, 3}, false},
		{leaderboardWeek{2027, 1}, false},
		{leaderboardWeek{2020, 53}, true},
		{leaderboardWeek{2021, 53}, false},
		{leaderboardWeek{2025, 52}, true},
		{leaderboardWeek{2025, 0}, false},
		{leaderboardWeek{0, 1}, false},
	} {
		if got := test.week.validAt(current); got != test.want {
			t.Errorf("week %v valid = %t, want %t", test.week, got, test.want)
		}
	}
}

func TestLeaderboardPointsVisibility(t *testing.T) {
	for _, live := range []bool{true, false} {
		row := bson.M{"id": "one", "username": "example", "score": 0.0}
		if live {
			row["points"] = 0
		}
		raw, err := bson.Marshal(row)
		if err != nil {
			t.Fatal(err)
		}
		var entry leaderboardEntry
		if err := bson.Unmarshal(raw, &entry); err != nil {
			t.Fatal(err)
		}
		data, err := json.Marshal(entry)
		if err != nil {
			t.Fatal(err)
		}
		var result map[string]any
		if err := json.Unmarshal(data, &result); err != nil {
			t.Fatal(err)
		}
		if value, ok := result["points"]; ok != live || (live && value != float64(0)) || result["score"] != float64(0) {
			t.Errorf("unexpected leaderboard row for live=%t: %s", live, data)
		}
	}
}
