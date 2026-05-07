.PHONY: run dev install clean

run: node_modules
	node server.js

dev: node_modules
	node --watch server.js

install: node_modules

node_modules: package.json
	npm install
	@touch node_modules

clean:
	rm -rf node_modules
