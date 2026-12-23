# OS-Learning Web App - build helpers
.PHONY: all test run zip clean

all: test

test:
	node tests/engine.test.js

run:
	@echo "Open index.html in a browser (no build step needed)."
	@xdg-open index.html 2>/dev/null || open index.html 2>/dev/null || true

zip:
	zip -r OS-Learning-Web-App.zip index.html css js assets vendor tests docs README.md Makefile

clean:
	rm -f OS-Learning-Web-App.zip
