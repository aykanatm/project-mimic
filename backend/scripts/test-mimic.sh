#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# FIX-11: target base URL. Default is the standalone backend on :3000;
# point at :4000 when testing the Docker Compose stack (nginx proxy).
BASE_URL="${MIMIC_BASE_URL:-http://localhost:3000}"

echo "🚀 Starting Mimic Backend Verification Tests..."

# 1. Create a new bin
echo -n "Testing: Create Bin... "
BIN_RESPONSE=$(curl -s -X POST ${BASE_URL}/api/bins)
BIN_ID=$(echo $BIN_RESPONSE | grep -oE '[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}')

if [ -z "$BIN_ID" ]; then
  echo -e "${RED}FAILED${NC}"
  echo "Response: $BIN_RESPONSE"
  exit 1
fi
echo -e "${GREEN}PASSED${NC} (Bin ID: $BIN_ID)"

# 2. Send a request to the bin and verify it's logged
echo -n "Testing: Request Capture... "
curl -s -X POST ${BASE_URL}/bin/$BIN_ID \
     -H "Content-Type: application/json" \
     -d '{"test": "data"}' > /dev/null

REQUESTS=$(curl -s ${BASE_URL}/api/bins/$BIN_ID/requests)
if [[ $REQUESTS == *"test-bin"* ]] || [[ $REQUESTS == *"$BIN_ID"* ]]; then
  echo -e "${GREEN}PASSED${NC}"
else
  echo -e "${RED}FAILED${NC}"
  echo "Requests log: $REQUESTS"
  exit 1
fi

# 3. Update mock response and verify change
echo -n "Testing: Mock Configuration... "
MOCK_BODY='{"status": "mocked", "value": 42}'
curl -s -X PUT ${BASE_URL}/api/bins/$BIN_ID/config \
     -H "Content-Type: application/json" \
     -d "{
       \"mock_status\": 201,
       \"mock_body\": $MOCK_BODY
     }" > /dev/null

RESPONSE=$(curl -s -w "\n%{http_code}" ${BASE_URL}/bin/$BIN_ID)
HTTP_CODE=$(echo "$RESPONSE" | tail -n 1)
BODY=$(echo "$RESPONSE" | sed '$d')

# Remove whitespace from BODY for comparison to avoid JSON formatting mismatches
CLEAN_BODY=$(echo "$BODY" | tr -d ' ')
CLEAN_MOCK=$(echo "$MOCK_BODY" | tr -d ' ')

if [[ "$HTTP_CODE" == "201" ]] && [[ "$CLEAN_BODY" == *"$CLEAN_MOCK"* ]]; then
  echo -e "${GREEN}PASSED${NC}"
else
  echo -e "${RED}FAILED${NC}"
  echo "Expected 201 and $MOCK_BODY, got $HTTP_CODE and $BODY"
  exit 1
fi

# 4. Cleanup: Delete the bin
echo -n "Testing: Bin Deletion... "
curl -s -X DELETE ${BASE_URL}/api/bins/$BIN_ID > /dev/null
FINAL_CHECK=$(curl -s -o /dev/null -w "%{http_code}" ${BASE_URL}/bin/$BIN_ID)

if [[ "$FINAL_CHECK" == "404" ]]; then
  echo -e "${GREEN}PASSED${NC}"
else
  echo -e "${RED}FAILED${NC} (Expected 404, got $FINAL_CHECK)"
  exit 1
fi

echo -e "\n${GREEN}✅ All Phase 2 tests passed successfully!${NC}"