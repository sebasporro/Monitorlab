FROM icr.io/appcafe/open-liberty:kernel-slim-java17-openj9-uber AS build

COPY --chown=1001:0 src/main/liberty/config/server.xml /config/server.xml
COPY --chown=1001:0 target/voronoi-app.war /config/apps/

RUN features.sh

EXPOSE 9080 9443
