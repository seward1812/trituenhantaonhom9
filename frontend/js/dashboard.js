
document.addEventListener("DOMContentLoaded", function () {
    const optimizeButton = document.getElementById("optimize-btn");
    const algorithmSelect = document.getElementById("algorithm-select");
    const statusMessage = document.getElementById("status-message");

    const totalDistance = document.getElementById("total-distance");
    const improvementDisplay = document.getElementById("improvement");
    const comparisonBody = document.getElementById("comparison-body");

    const algorithmNames = {
        nearest_neighbor: "Nearest Neighbor",
        two_opt: "Nearest Neighbor + 2-opt",
        nearest_insertion: "Nearest Insertion",
        farthest_insertion: "Farthest Insertion"
    };

    let routeLine = null;

    // ==========================================
    // STATUS MESSAGE
    // ==========================================

    function showStatus(message, type = "info") {
        statusMessage.textContent = message;
        statusMessage.dataset.type = type;
    }

    // ==========================================
    // DISPLAY ALGORITHM COMPARISON
    // ==========================================

    function displayComparison(comparison) {
        comparisonBody.innerHTML = "";

        if (!comparison || Object.keys(comparison).length === 0) {
            comparisonBody.innerHTML =
                '<tr><td colspan="4" class="empty-table">' +
                'No comparison data available.' +
                '</td></tr>';
            return;
        }

        Object.entries(comparison).forEach(function ([algorithm, result]) {
            const row = document.createElement("tr");

            const name = algorithmNames[algorithm] || algorithm;

            const distance = Number(result.distance);
            const executionTime = Number(result.execution_time);
            const improvement = Number(result.improvement);

            const distanceText = Number.isFinite(distance)
                ? distance.toFixed(3) + " km"
                : "--";

            const timeText = Number.isFinite(executionTime)
                ? executionTime.toFixed(4) + " ms"
                : "--";

            const improvementText = Number.isFinite(improvement)
                ? improvement.toFixed(2) + "%"
                : "--";

            const cells = [
                name,
                distanceText,
                timeText,
                improvementText
            ];

            cells.forEach(function (value) {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            comparisonBody.appendChild(row);
        });
    }

    // ==========================================
    // DRAW REAL ROAD ROUTE
    // ==========================================

    function drawRoute(routeGeometry) {
        const map = window.routeOptMap;

        if (!map) {
            throw new Error("Không tìm thấy bản đồ.");
        }

        if (!Array.isArray(routeGeometry) || routeGeometry.length < 2) {
            throw new Error(
                "OSRM không trả về hình dạng tuyến đường hợp lệ."
            );
        }

        const latLngs = routeGeometry.map(function (coordinate) {
            if (!Array.isArray(coordinate) || coordinate.length < 2) {
                throw new Error("Tọa độ tuyến đường không hợp lệ.");
            }

            const lng = Number(coordinate[0]);
            const lat = Number(coordinate[1]);

            if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
                throw new Error("Tọa độ tuyến đường không hợp lệ.");
            }

            return [lat, lng];
        });

        if (routeLine) {
            map.removeLayer(routeLine);
            routeLine = null;
        }

        routeLine = L.polyline(latLngs, {
            color: "#38bdf8",
            weight: 5,
            opacity: 0.95,
            lineJoin: "round"
        }).addTo(map);

        window.routeOptRouteLine = routeLine;

        map.fitBounds(routeLine.getBounds(), {
            padding: [40, 40]
        });
    }

    // ==========================================
    // OPTIMIZE ROUTE
    // ==========================================

    optimizeButton.addEventListener("click", async function () {
        const markers = window.routeOptMarkers || [];

        if (markers.length < 2) {
            showStatus(
                "Vui lòng thêm ít nhất 2 điểm giao hàng.",
                "error"
            );
            return;
        }

        if (markers.length > 100) {
            showStatus(
                "Số điểm giao hàng tối đa là 100.",
                "error"
            );
            return;
        }

        optimizeButton.disabled = true;

        showStatus(
            "Đang tính toán và tối ưu lộ trình...",
            "info"
        );

        try {
            // Get delivery coordinates
            const points = markers.map(function (marker) {
                const position = marker.getLatLng();

                return [
                    position.lat,
                    position.lng
                ];
            });

            const algorithm = algorithmSelect.value;

            // Send request to Backend
            const response = await fetch(
                "http://127.0.0.1:5000/api/optimize",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        points: points,
                        algorithm: algorithm
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.error || "Không thể tối ưu lộ trình."
                );
            }

            // Draw actual OSRM road route
            drawRoute(data.route_geometry);

            // Display total road distance
            const roadDistance = Number(
                data.road_distance ?? data.total_distance
            );

            if (!Number.isFinite(roadDistance)) {
                throw new Error("Khoảng cách trả về không hợp lệ.");
            }

            totalDistance.innerHTML =
                roadDistance.toFixed(3) +
                " <small>km</small>";

            // Display estimated travel duration
            const duration = document.getElementById("route-duration");

            if (duration && data.duration_minutes !== undefined) {
                duration.textContent =
                    Number(data.duration_minutes).toFixed(1) +
                    " phút";
            }

            // Display selected algorithm improvement
            improvementDisplay.textContent =
                Number(data.improvement).toFixed(2) + "%";

            // Display comparison of all algorithms
            displayComparison(data.comparison);

            const selectedName =
                algorithmNames[algorithm] || algorithm;

            showStatus(
                "Đã tối ưu thành công bằng " + selectedName + ".",
                "success"
            );

        } catch (error) {
            console.error("RouteOpt error:", error);

            showStatus(error.message, "error");

        } finally {
            optimizeButton.disabled = false;
        }
    });

    // ==========================================
    // CLEAR ROUTE DISPLAY
    // ==========================================

    const clearButton = document.getElementById("clear-markers-btn");

    if (clearButton) {
        clearButton.addEventListener("click", function () {
            const map = window.routeOptMap;

            if (routeLine && map) {
                map.removeLayer(routeLine);

                routeLine = null;
                window.routeOptRouteLine = null;
            }

            comparisonBody.innerHTML =
                '<tr><td colspan="4" class="empty-table">' +
                'No comparison data available yet.' +
                '</td></tr>';

            totalDistance.innerHTML =
                '-- <small>km</small>';

            improvementDisplay.textContent = "--%";

            const duration = document.getElementById("route-duration");

            if (duration) {
                duration.textContent = "--";
            }

            showStatus("Đã xóa lộ trình.", "info");
        });
    }

    console.log("RouteOpt Dashboard loaded successfully!");
});
