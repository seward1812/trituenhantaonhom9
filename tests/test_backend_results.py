from backend.app import get_algorithm_results


def test_all_algorithms_return_execution_time_in_ms():
    matrix = [
        [0, 1, 4, 2],
        [1, 0, 2, 4],
        [4, 2, 0, 1],
        [2, 4, 1, 0],
    ]

    results = get_algorithm_results(matrix)

    expected_algorithms = {
        "nearest_neighbor",
        "two_opt",
        "nearest_insertion",
        "farthest_insertion",
    }

    assert set(results.keys()) == expected_algorithms

    for algorithm, result in results.items():
        assert "execution_time" in result, (
            f"{algorithm} chưa có execution_time"
        )
        assert isinstance(result["execution_time"], (int, float))
        assert result["execution_time"] >= 0
