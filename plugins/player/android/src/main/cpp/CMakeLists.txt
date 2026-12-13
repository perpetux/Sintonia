# Libreria minuscola con la chiave di Telegram (chiave.c, scritto da .github/scripts/chiave.py durante la build;
# senza, chiave-vuota.c: Telegram resta spento).
cmake_minimum_required(VERSION 3.10)
project(sintoniak C)
if(EXISTS ${CMAKE_CURRENT_SOURCE_DIR}/chiave.c)
  add_library(sintoniak SHARED chiave.c)
else()
  add_library(sintoniak SHARED chiave-vuota.c)
endif()
